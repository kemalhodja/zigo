import { NextResponse } from "next/server";
import { z } from "zod";

import {
  createBankTransferRequest,
  createBankTransferSchema,
  getBankTransferAccounts,
  getBankTransferConfig,
  getUserBankTransferRequests,
  hasBankTransferConfigured,
  resolveBankTransferPlan,
} from "@/lib/domain/bank-transfer";
import { getBillingPlatformMessage, isWebCheckoutAllowedForRequest } from "@/lib/domain/billing-platform";
import { shouldBlockSelfServeOrgCheckout } from "@/lib/domain/organization-sales";
import { getCurrentProfile, parseOrganizationType } from "@/lib/domain/profiles";
import { resolveSponsorCategory } from "@/lib/domain/sponsored-pricing";
import { getServerLocale, getServerMessages } from "@/lib/i18n/server";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const messages = await getServerMessages();
  const h = messages.billingUi.havale;

  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const requests = await getUserBankTransferRequests(supabase, profile.id);
    return NextResponse.json({
      data: {
        configured: hasBankTransferConfigured(),
        bank: getBankTransferConfig(),
        banks: getBankTransferAccounts(),
        requests,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : h.apiLoadFailed;
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  const locale = await getServerLocale();
  const messages = await getServerMessages();
  const h = messages.billingUi.havale;

  try {
    if (!hasBankTransferConfigured()) {
      return NextResponse.json({ error: h.apiNotConfigured }, { status: 503 });
    }

    if (!isWebCheckoutAllowedForRequest(request)) {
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

    const rateLimit = await checkRateLimitAsync(`bank-transfer:${profile.id}`, 10, 60 * 60_000, {
      failOpenToLocal: true,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok fazla ödeme bildirimi denemesi yaptınız. Lütfen biraz bekleyin." },
        {
          status: 429,
          headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
        },
      );
    }

    const body = createBankTransferSchema.parse(await request.json());

    // Rol-plan uyum kontrolü: kullanıcının rolüyle uyuşmayan plan talep edilirse doğru plana eşle
    let targetPlanId = body.planId;
    const isSponsorPlan = targetPlanId.startsWith("sponsor-");
    const isTeacherPlan = targetPlanId.includes("teachers");
    const isInstitutionPlan = targetPlanId.includes("institution") || targetPlanId.includes("platform") || targetPlanId.includes("publisher");
    const isStudentOrParent = profile.role === "student" || profile.role === "parent";

    if (isSponsorPlan) {
      if (isStudentOrParent) {
        return NextResponse.json(
          { error: "Sponsorlu tanıtım paketleri yalnızca öğretmen ve eğitim kurumu hesapları içindir." },
          { status: 403 },
        );
      }
      const category = resolveSponsorCategory({
        role: profile.role,
        organization_type: parseOrganizationType(profile.organization_type),
      });
      const days = targetPlanId.includes("30") ? 30 : 7;
      targetPlanId = `sponsor-${category}-${days}`;
    } else if (isStudentOrParent && (isTeacherPlan || isInstitutionPlan)) {
      const interval = targetPlanId.includes("yearly") ? "yearly" : "monthly";
      targetPlanId = `zigo-plus-student-${interval}`;
    } else if (profile.role === "teacher" && !isTeacherPlan && !isInstitutionPlan) {
      const interval = targetPlanId.includes("yearly") ? "yearly" : "monthly";
      targetPlanId = `zigo-plus-teachers-${interval}`;
    } else if (
      (profile.role === "education_institution" ||
        profile.role === "education_platform" ||
        profile.role === "publisher") &&
      !isInstitutionPlan
    ) {
      const interval = targetPlanId.includes("yearly") ? "yearly" : "monthly";
      if (profile.role === "education_platform") {
        targetPlanId = `zigo-plus-platform-${interval}`;
      } else if (profile.role === "publisher") {
        targetPlanId = `zigo-plus-publisher-${interval}`;
      } else {
        targetPlanId = `zigo-plus-educational-institutions-${interval}`;
      }
    }

    resolveBankTransferPlan(targetPlanId, profile.created_at);

    if (shouldBlockSelfServeOrgCheckout(parseOrganizationType(profile.organization_type), targetPlanId)) {
      return NextResponse.json(
        {
          error: h.apiOrgBlocked,
          code: "ORG_SALES_ASSISTED",
        },
        { status: 403 },
      );
    }

    const transferRequest = await createBankTransferRequest(supabase, targetPlanId, profile.created_at);

    return NextResponse.json({
      data: {
        request: transferRequest,
        bank: getBankTransferConfig(),
        banks: getBankTransferAccounts(),
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: h.apiInvalidRequest }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : h.apiCreateFailed;
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
