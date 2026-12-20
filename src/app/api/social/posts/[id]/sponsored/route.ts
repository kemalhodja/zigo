import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { openSponsoredAdUrl } from "@/lib/domain/sponsored-ads";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Geçersiz reklam kimliği." }, { status: 400 });
    }

    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
    }

    const rate = await checkRateLimitAsync(`sponsored-click:${profile.id}:${id}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Çok sık reklam tıklama isteği gönderildi. Lütfen biraz bekleyin." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } },
      );
    }

    const url = await openSponsoredAdUrl(supabase, id);
    return NextResponse.json({ data: { url } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sponsorlu reklam açılamadı.";
    const inactive =
      message.toLowerCase().includes("not active") ||
      message.toLowerCase().includes("expired");

    if (inactive) {
      return NextResponse.json(
        { error: "Bu sponsorlu reklam artık aktif değil.", code: "SPONSORED_INACTIVE" },
        { status: 410 },
      );
    }

    return NextResponse.json({ error: message }, { status: 400 });
  }
}
