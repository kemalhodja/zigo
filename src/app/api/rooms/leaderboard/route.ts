import { NextResponse } from "next/server";

import { getRoomBySlug, getRoomPhase, type RoomCompetitor } from "@/lib/domain/focus-rooms";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    if (!slug || !getRoomBySlug(slug)) {
      return NextResponse.json({ error: "Geçerli bir oda kodu gerekli." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await asUntyped(supabase).rpc("get_room_leaderboard", {
      p_slug: slug,
      p_limit: 10,
    });

    if (error) {
      console.warn("get_room_leaderboard fallback:", error.message);
      return NextResponse.json({ data: { competitors: [] as RoomCompetitor[] } });
    }

    const competitors = (data ?? []) as RoomCompetitor[];
    return NextResponse.json({ data: { competitors } });
  } catch (error) {
    console.warn("GET /api/rooms/leaderboard fallback:", error);
    return NextResponse.json({ data: { competitors: [] as RoomCompetitor[] } });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rate = await checkRateLimitAsync(`room-block:${profile.id}`, 10, 30 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ error: "Çok sık blok tamamlama isteği." }, { status: 429 });
    }

    const body = await request.json();
    const { slug, blockIndex } = body as { slug?: string; blockIndex?: number };

    if (!slug || !getRoomBySlug(slug) || typeof blockIndex !== "number" || !Number.isInteger(blockIndex)) {
      return NextResponse.json({ error: "Geçersiz parametreler." }, { status: 400 });
    }

    const currentPhase = getRoomPhase();
    const isValidWindow =
      blockIndex === currentPhase.blockIndex - 1 ||
      (blockIndex === currentPhase.blockIndex && currentPhase.phase === "break");
    if (!isValidWindow) {
      return NextResponse.json(
        { error: "Bu odak bloğu henüz tamamlanmadı veya süresi geçti." },
        { status: 400 },
      );
    }

    const adminDb = createAdminClient() ?? supabase;
    const { data, error } = await asUntyped(adminDb).rpc("complete_focus_block", {
      p_user_id: profile.id,
      p_room_slug: slug,
      p_block_index: blockIndex,
    });

    if (error) {
      console.warn("complete_focus_block fallback:", error.message);
      return NextResponse.json({ data: { awarded: false, points: 0 } });
    }

    return NextResponse.json({ data });
  } catch (error) {
    console.warn("POST /api/rooms/leaderboard fallback:", error);
    return NextResponse.json({ data: { awarded: false, points: 0 } });
  }
}
