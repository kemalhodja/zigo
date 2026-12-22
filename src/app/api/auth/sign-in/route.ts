import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "edge";

import { RateLimitExceededError } from "@/lib/domain/api-errors";
import { requiresEmailConfirmation } from "@/lib/domain/auth-gates";
import {
  authEmailSchema,
  authPasswordSchema,
  enforceAuthRateLimit,
  verifyAuthRecaptcha,
} from "@/lib/server/auth-request";
import { createAuthActionClient, persistRememberMePreference } from "@/lib/supabase/server";

const authSchema = z.object({
  email: authEmailSchema,
  password: authPasswordSchema,
  rememberMe: z.boolean().optional().default(true),
  recaptchaToken: z.string().trim().min(1).optional(),
});

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const body = authSchema.parse(rawBody);

    const rateLimit = await enforceAuthRateLimit(request, "sign-in", 15, 15 * 60_000, body.email);
    if (!rateLimit.allowed) {
      throw new RateLimitExceededError(
        "Çok fazla giriş denemesi. Bir süre bekleyip tekrar dene.",
        rateLimit.retryAfterSeconds,
      );
    }

    const recaptcha = await verifyAuthRecaptcha(request, body.recaptchaToken);
    if (!recaptcha.ok) {
      return NextResponse.json({ error: recaptcha.message }, { status: recaptcha.status });
    }

    const rememberMe = body.rememberMe ?? true;
    const supabase = await createAuthActionClient(rememberMe);

    let { data, error } = await supabase.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });

    // If login fails with invalid credentials, try role-masked sibling emails (+student, +teacher, +parent).
    if (error && error.message.toLowerCase().includes("invalid login credentials")) {
      const parts = body.email.split("@");
      if (parts.length === 2 && !parts[0].includes("+")) {
        for (const suffix of ["student", "teacher", "parent"] as const) {
          const maskedEmail = `${parts[0]}+${suffix}@${parts[1]}`;
          const maskedAttempt = await supabase.auth.signInWithPassword({
            email: maskedEmail,
            password: body.password,
          });
          if (!maskedAttempt.error) {
            data = maskedAttempt.data;
            error = null;
            break;
          }
          if (
            maskedAttempt.error.status === 429 ||
            maskedAttempt.error.message.toLowerCase().includes("rate limit")
          ) {
            error = maskedAttempt.error;
            break;
          }
        }
      }
    }

    if (error) {
      return NextResponse.json(
        { error: getSignInErrorMessage(error.message, error.status) },
        { status: getSignInStatus(error.message, error.status) },
      );
    }

    if (data.user && requiresEmailConfirmation(data.user)) {
      await supabase.auth.signOut();
      return NextResponse.json(
        {
          error: "E-postanı doğrulamadan giriş yapamazsın. Gelen kutunu kontrol et.",
          needsEmailConfirmation: true,
        },
        { status: 403 },
      );
    }

    if (data.user) {
      const { data: userRow } = await supabase
        .from("users")
        .select("account_status")
        .eq("id", data.user.id)
        .maybeSingle();
      if (userRow?.account_status === "suspended" || userRow?.account_status === "closed") {
        await supabase.auth.signOut();
        return NextResponse.json(
          {
            error: "Hesabınız askıya alınmış veya kapatılmıştır. Destek ekibiyle iletişime geçin.",
          },
          { status: 403 },
        );
      }
    }

    await persistRememberMePreference(rememberMe);

    const { data: isPlatformAdmin } = await supabase.rpc("current_user_is_platform_admin");

    return NextResponse.json({ data, isPlatformAdmin: Boolean(isPlatformAdmin) });
  } catch (error) {
    if (error instanceof RateLimitExceededError) {
      return NextResponse.json(
        { error: error.message, code: "RATE_LIMITED", retryAfterSeconds: error.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(error.retryAfterSeconds) } },
      );
    }

    const message = error instanceof z.ZodError
      ? "Geçerli e-posta ve en az 8 karakterli şifre gir."
      : error instanceof Error
        ? error.message
        : "Giriş tamamlanamadı.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

function getSignInStatus(message: string, status?: number) {
  const normalized = message.toLowerCase();
  if (status === 429 || normalized.includes("rate limit")) {
    return 429;
  }
  return 400;
}

function getSignInErrorMessage(message: string, status?: number) {
  const normalized = message.toLowerCase();

  if (status === 429 || normalized.includes("rate limit")) {
    return "Çok fazla giriş denemesi. Bir süre bekleyip tekrar dene.";
  }

  if (normalized.includes("invalid") || normalized.includes("credentials")) {
    return "E-posta veya şifre hatalı.";
  }

  if (normalized.includes("confirm")) {
    return "E-postanı doğrula, sonra tekrar giriş yap.";
  }

  return "Giriş tamamlanamadı. Bilgilerini kontrol edip tekrar dene.";
}
