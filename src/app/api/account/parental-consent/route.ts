import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import {
  createParentalConsentRequest,
  getParentalConsentStatus,
} from "@/lib/domain/parental-consent";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  parentEmail: z.string().trim().min(5).max(200),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const status = await getParentalConsentStatus(supabase, profile.id);
    return NextResponse.json({ data: { status } });
  } catch (error) {
    return respondWithDomainError(error, "Onam durumu alınamadı.");
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (profile.role !== "student") {
      return NextResponse.json({ error: "Ebeveyn onam talebi yalnızca öğrenci hesapları için oluşturulabilir." }, { status: 403 });
    }

    const rl = await checkRateLimitAsync(`parental-consent:${profile.id}`, 5, 60 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Çok fazla onam talebi gönderdiniz. Lütfen daha sonra tekrar deneyin." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
      );
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ error: "Sunucu yapılandırması eksik." }, { status: 503 });
    }

    const body = requestSchema.parse(await request.json().catch(() => ({})));
    if (profile.email && body.parentEmail.trim().toLowerCase() === profile.email.trim().toLowerCase()) {
      return NextResponse.json({ error: "Veli e-postası öğrencinin kendi e-postası ile aynı olamaz." }, { status: 400 });
    }
    const result = await createParentalConsentRequest(admin, profile.id, body.parentEmail);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    // Never return the raw approval token to the student to prevent self-approval.
    return NextResponse.json({
      data: {
        status: "pending",
        parentEmail: result.parentEmail,
      },
    });
  } catch (error) {
    return respondWithDomainError(error, "Onam talebi oluşturulamadı.");
  }
}
