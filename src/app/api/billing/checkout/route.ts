import { NextResponse } from "next/server";
import { z } from "zod";

import { createZigoPlusCheckoutSession, hasStripeConfigured } from "@/lib/domain/billing";
import { getBillingPlatformMessage, isWebCheckoutAllowedForRequest } from "@/lib/domain/billing-platform";
import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { findPlanGroup } from "@/lib/domain/subscription-plans";
import { getServerLocale } from "@/lib/i18n/server";
import { captureServerEvent } from "@/lib/server/analytics";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

const checkoutSchema = z.object({
  planId: z.string().trim().min(3).max(80).optional(),
});

export async function POST(request: Request) {
  try {
    if (!hasStripeConfigured()) {
      return NextResponse.json(
        { error: "Stripe henüz yapılandırılmadı. Yerel demo için dev activate kullanın." },
        { status: 503 },
      );
    }

    if (!isWebCheckoutAllowedForRequest(request)) {
      const locale = await getServerLocale();
      return NextResponse.json(
        { error: getBillingPlatformMessage(locale), code: "PLAY_STORE_BILLING_REQUIRED" },
        { status: 403 },
      );
    }

    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await checkRateLimitAsync(`billing-checkout:${profile.id}`, 10, 60_000, {
      failOpenToLocal: true,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık ödeme oturumu başlatıldı. Biraz sonra tekrar deneyin.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const body = checkoutSchema.parse(await request.json().catch(() => ({})));
    const defaultPlanId =
      profile.role === "teacher"
        ? "zigo-plus-teachers-monthly"
        : profile.role === "student" || profile.role === "parent"
          ? "zigo-plus-student-monthly"
          : "zigo-plus-student-monthly";
    let planId = body.planId ?? defaultPlanId;

    // Rol-plan uyum kontrolü: kullanıcının rolüyle uyuşmayan plan talep edilirse doğru plana eşle
    const isTeacherPlan = planId.includes("teachers");
    const isInstitutionPlan = planId.includes("institution") || planId.includes("platform") || planId.includes("publisher");
    const isStudentOrParent = profile.role === "student" || profile.role === "parent";

    if (isStudentOrParent && (isTeacherPlan || isInstitutionPlan)) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      planId = `zigo-plus-student-${interval}`;
    } else if (profile.role === "teacher" && !isTeacherPlan && !isInstitutionPlan) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      planId = `zigo-plus-teachers-${interval}`;
    } else if (
      (profile.role === "education_institution" ||
        profile.role === "education_platform" ||
        profile.role === "publisher") &&
      !isInstitutionPlan
    ) {
      const interval = planId.includes("yearly") ? "yearly" : "monthly";
      if (profile.role === "education_platform") {
        planId = `zigo-plus-platform-${interval}`;
      } else if (profile.role === "publisher") {
        planId = `zigo-plus-publisher-${interval}`;
      } else {
        planId = `zigo-plus-educational-institutions-${interval}`;
      }
    }

    if (!findPlanGroup(planId)) {
      return NextResponse.json({ error: "Geçersiz abonelik planı." }, { status: 400 });
    }

    if (shouldBlockSelfServeOrgCheckout(parseOrganizationType(profile.organization_type), planId)) {
      return NextResponse.json(
        {
          error:
            "Kurumsal abonelikler satış ekibi üzerinden açılır. WhatsApp ile kurumsal teklif alın.",
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }

  const session = await createZigoPlusCheckoutSession(
    profile.id,
    profile.email,
    planId,
    profile.created_at,
  );

  void captureServerEvent(profile.id, "checkout_started", { plan_id: planId });

  return NextResponse.json({ data: { url: session.url, planId } });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz checkout isteği." }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : "Checkout could not be started.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
