import { NextResponse } from "next/server";

import { deleteAccountRequestSchema, requestAccountDeletion } from "@/lib/domain/account-compliance";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = await checkRateLimitAsync(`account-delete-request:${profile.id}`, 5, 60 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Çok sık silme talebi gönderdiniz. Lütfen daha sonra tekrar deneyin." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const body = deleteAccountRequestSchema.parse(await request.json().catch(() => ({})));
    const data = await requestAccountDeletion(supabase, body);
    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deletion request failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
