import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { z } from "zod";

import { RateLimitExceededError } from "@/lib/domain/api-errors";
import { isEmailConfirmationEnforced, requiresEmailConfirmation } from "@/lib/domain/auth-gates";
import { getSiteUrl } from "@/lib/domain/deploy-config";
import { validateInviteCodeFormat } from "@/lib/domain/invite-codes";
import { createParentalConsentRequest, isMinorBirthYear } from "@/lib/domain/parental-consent";
import { REGISTRATION_ACCOUNT_KIND_VALUES,resolveRegistrationAccount } from "@/lib/domain/registration-account";
import { isSubscriptionCampaignActive } from "@/lib/domain/subscription-campaign";
import { captureServerEvent } from "@/lib/server/analytics";
import {
  authEmailSchema,
  enforceAuthRateLimit,
  registrationPasswordSchema,
  verifyAuthRecaptcha,
} from "@/lib/server/auth-request";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { createAuthActionClient, persistRememberMePreference } from "@/lib/supabase/server";

async function tryRedeemInvite(
  supabase: SupabaseClient<Database>,
  userId: string,
  inviteCode: string | undefined,
) {
  if (!inviteCode) return;
  const validated = validateInviteCodeFormat(inviteCode);
  if (!validated.ok) return;
  try {
    await supabase.rpc("redeem_invite_code", { raw_code: validated.code, redeemer: userId });
  } catch {
    // Invite redeem is best-effort during signup.
  }
}

const authSchema = z.object({
  email: authEmailSchema,
  fullName: z
    .string()
    .trim()
    .min(2, "Ad soyad en az 2 karakter olmalı.")
    .max(100, "Ad soyad en fazla 100 karakter olabilir."),
  city: z
    .string({ message: "Lütfen bulunduğunuz ili seçin." })
    .trim()
    .min(2, "Lütfen bulunduğunuz ili seçin.")
    .max(100, "İl adı en fazla 100 karakter olabilir."),
  password: registrationPasswordSchema,
  role: z.enum(["teacher", "parent", "student"]).optional(),
  accountKind: z.enum(REGISTRATION_ACCOUNT_KIND_VALUES).optional(),
  organizationType: z
    .enum(["kurs", "okul", "egitim_kurumu", "egitim_platformu", "yayinevi"])
    .nullish(),
  inviteCode: z.string().trim().min(4).max(32).optional(),
  recaptchaToken: z.string().trim().min(1).optional(),
  birthYear: z.number().int().optional(),
  parentEmail: z.string().trim().max(200).optional(),
}).refine((value) => Boolean(value.role || value.accountKind), {
  message: "Hesap türü seçin.",
});

export async function POST(request: Request) {
  try {
    const requestUrl = new URL(request.url);
    const rawBody = await request.json();
    const body = authSchema.parse(rawBody);
    const account = body.accountKind
      ? resolveRegistrationAccount(body.accountKind)
      : {
          role: body.role ?? "student",
          organizationType: body.organizationType ?? null,
        };

    const rateLimit = await enforceAuthRateLimit(request, "sign-up", 6, 60 * 60_000);
    if (!rateLimit.allowed) {
      throw new RateLimitExceededError(
        "Çok fazla kayıt denemesi. Lütfen daha sonra tekrar dene.",
        rateLimit.retryAfterSeconds,
      );
    }

    const recaptcha = await verifyAuthRecaptcha(request, body.recaptchaToken);
    if (!recaptcha.ok) {
      return NextResponse.json({ error: recaptcha.message }, { status: recaptcha.status });
    }

    const userMetadata = {
      full_name: body.fullName,
      role: account.role,
      city: body.city,
      ...(account.organizationType ? { organization_type: account.organizationType } : {}),
      ...(body.accountKind ? { account_kind: body.accountKind } : {}),
    };

    const supabase = await createAuthActionClient(true);

    if (!isEmailConfirmationEnforced()) {
      const admin = createAdminClient();
      if (!admin) {
        return NextResponse.json(
          { error: "Kayıt servisi yapılandırılmamış. Lütfen daha sonra tekrar dene." },
          { status: 503 },
        );
      }

      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: body.email,
        password: body.password,
        email_confirm: true,
        user_metadata: userMetadata,
      });

      if (createError) {
        return NextResponse.json(
          { error: getSignUpErrorMessage(createError.message, createError.status) },
          { status: getSignUpStatus(createError.message, createError.status) },
        );
      }

      if (created.user?.id) {
        await admin.from("users").update({ city: body.city }).eq("id", created.user.id);
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: body.email,
        password: body.password,
      });

      if (signInError || !signInData.session) {
        return NextResponse.json(
          {
            error: signInError
              ? getSignUpErrorMessage(signInError.message, signInError.status)
              : "Hesap oluşturuldu ama oturum açılamadı. Giriş yapmayı dene.",
            profileCreated: Boolean(created.user),
            needsEmailConfirmation: false,
          },
          { status: signInError ? getSignUpStatus(signInError.message, signInError.status) : 503 },
        );
      }

      await persistRememberMePreference(true);
      const isMinor = Boolean(body.birthYear && isMinorBirthYear(body.birthYear));
      if (signInData.user?.id && isMinor && body.parentEmail) {
        // Best-effort: a pending consent record is created for minors whose
        // parent email was supplied during signup.
        const adminForConsent = createAdminClient();
        if (adminForConsent) {
          await createParentalConsentRequest(adminForConsent, signInData.user.id, body.parentEmail);
        }
      }
      if (signInData.user?.id) {
        await tryRedeemInvite(supabase, signInData.user.id, body.inviteCode);
      }

      void captureServerEvent(signInData.user?.id ?? body.email, "signed_up", {
        role: account.role,
      city: body.city,
        account_kind: body.accountKind ?? null,
        has_invite: Boolean(body.inviteCode),
        is_minor: isMinor,
      });

      return NextResponse.json({
        data: {
          user: signInData.user,
        },
        profileCreated: Boolean(created.user),
        needsEmailConfirmation: false,
        parentalConsentRequired: isMinor && !body.parentEmail,
        message: getSignUpSuccessMessage(false, account.role),
      });
    }

    const siteUrl = getSiteUrl(requestUrl.origin);

    let { data, error } = await supabase.auth.signUp({
      email: body.email,
      password: body.password,
      options: {
        emailRedirectTo: new URL("/auth/callback?next=/onboarding", siteUrl).toString(),
        data: userMetadata,
      },
    });

    if (error && (error.message.toLowerCase().includes("already registered") || error.status === 422 || error.message.toLowerCase().includes("user already exists"))) {
      const parts = body.email.split("@");
      if (parts.length === 2 && !parts[0].includes("+")) {
        const maskedEmail = `${parts[0]}+${account.role}@${parts[1]}`;
        const maskedAttempt = await supabase.auth.signUp({
          email: maskedEmail,
          password: body.password,
          options: {
            emailRedirectTo: new URL("/auth/callback?next=/onboarding", siteUrl).toString(),
            data: userMetadata,
          },
        });
        
        if (!maskedAttempt.error) {
          data = maskedAttempt.data;
          error = null;
        }
      }
    }

    if (error) {
      return NextResponse.json(
        { error: getSignUpErrorMessage(error.message, error.status) },
        { status: getSignUpStatus(error.message, error.status) },
      );
    }

    if (data.user && (!data.user.identities || data.user.identities.length === 0)) {
      // One more try for masking if identities is empty (meaning email taken without error in some Supabase configs)
      const parts = body.email.split("@");
      if (parts.length === 2 && !parts[0].includes("+")) {
        const maskedEmail = `${parts[0]}+${account.role}@${parts[1]}`;
        const maskedAttempt = await supabase.auth.signUp({
          email: maskedEmail,
          password: body.password,
          options: {
            emailRedirectTo: new URL("/auth/callback?next=/onboarding", siteUrl).toString(),
            data: userMetadata,
          },
        });
        if (!maskedAttempt.error && maskedAttempt.data.user && maskedAttempt.data.user.identities && maskedAttempt.data.user.identities.length > 0) {
          data = maskedAttempt.data;
        } else {
          return NextResponse.json(
            { error: "Bu e-posta zaten kayıtlı. Giriş yapmayı dene veya rolünüzle ilişkili başka e-posta kullanın." },
            { status: 400 },
          );
        }
      } else {
        return NextResponse.json(
          { error: "Bu e-posta zaten kayıtlı. Giriş yapmayı dene." },
          { status: 400 },
        );
      }
    }

    if (data.user?.id) {
      const adminClient = createAdminClient();
      if (adminClient) {
        await adminClient.from("users").update({ city: body.city }).eq("id", data.user.id);
      }
    }

    const needsEmailConfirmation = !data.session || Boolean(data.user && requiresEmailConfirmation(data.user));

    if (data.session && data.user && requiresEmailConfirmation(data.user)) {
      await supabase.auth.signOut();
    } else if (data.session) {
      await persistRememberMePreference(true);
      if (data.user?.id) {
        await tryRedeemInvite(supabase, data.user.id, body.inviteCode);
      }
    }

    return NextResponse.json({
      data: {
        user: data.user,
      },
      profileCreated: Boolean(data.user),
      needsEmailConfirmation,
      message: getSignUpSuccessMessage(needsEmailConfirmation, account.role),
    });
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return NextResponse.json(
        { error: error.message, code: "RATE_LIMITED", retryAfterSeconds: error.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } },
      );
    }

    const message = error instanceof z.ZodError
      ? getSignUpValidationMessage(error)
      : error instanceof Error
        ? error.message
        : "Kayıt tamamlanamadı.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

function getSignUpValidationMessage(error: z.ZodError) {
  for (const issue of error.issues) {
    if (issue.path[0] === "city") {
      return "Lütfen bulunduğunuz ili seçin.";
    }
    if (issue.path[0] === "email") {
      return "Geçerli bir e-posta adresi gir.";
    }
    if (issue.path[0] === "fullName" && issue.message) {
      return issue.message;
    }
    if (issue.path[0] === "password" && issue.message) {
      return issue.message;
    }
    if (issue.message) {
      return issue.message;
    }
  }

  return "Geçerli e-posta, ad soyad, rol ve güçlü bir şifre gir.";
}

function getSignUpStatus(message: string, status?: number) {
  const normalized = message.toLowerCase();
  if (status === 429 || normalized.includes("rate limit")) {
    return 429;
  }
  return 400;
}

function getSignUpSuccessMessage(needsEmailConfirmation: boolean, role?: string) {
  const trialText = role === "teacher" ? "30 gün (1 ay)" : "7 gün";
  const campaignMessage = isSubscriptionCampaignActive() ? ` ${trialText} ücretsiz deneme süresi ile başlayın.` : "";
  return needsEmailConfirmation
    ? `Hesap oluşturuldu. E-postanı doğrula, ardından giriş yap.${campaignMessage}`
    : `Hesap oluşturuldu. Kuruluma devam et.${campaignMessage}`;
}

function getSignUpErrorMessage(message: string, status?: number) {
  const normalized = message.toLowerCase();

  if (status === 429 || normalized.includes("rate limit") || normalized.includes("over_email_send_rate_limit")) {
    return "Çok fazla kayıt denemesi yapıldı. Bir saat bekleyip tekrar dene veya farklı bir ağ dene.";
  }

  if (normalized.includes("already") || normalized.includes("registered") || normalized.includes("exists")) {
    return "Bu e-posta zaten kayıtlı. Giriş yapmayı dene.";
  }

  if (normalized.includes("password")) {
    return "En az 8 karakterli daha güçlü bir şifre kullan.";
  }

  if (normalized.includes("invalid email") || normalized.includes("unable to validate email")) {
    return "Geçerli bir e-posta adresi gir.";
  }

  return "Hesap oluşturulamadı. Bilgilerini kontrol edip tekrar dene.";
}
