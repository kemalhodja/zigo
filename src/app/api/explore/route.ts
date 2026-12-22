import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    await getCurrentProfile(supabase).catch(() => null);

    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get("limit") ?? 30);
    const rawOffset = Number(searchParams.get("offset") ?? 0);
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 30;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
    const query = (searchParams.get("q") ?? "").trim();
    const format = (searchParams.get("format") ?? "all").trim();

    if (format === "teachers") {
      return NextResponse.json({ tiles: [], hasMore: false, nextOffset: offset });
    }

    const db = createAdminClient() ?? supabase;

    let dbQuery = db
      .from("social_posts")
      .select(
        `
        id,
        title,
        caption,
        media_url,
        media_type,
        created_at,
        author:users!author_id!inner (
          id,
          role,
          is_verified,
          is_private
        )
      `,
      )
      .not("area_id", "is", null)
      .eq("is_discoverable", true)
      .eq("followers_only", false)
      .neq("target_audience", "followers")
      .not("author.role", "in", '("student","parent")')
      .eq("author.is_verified", true)
      .eq("author.is_private", false)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + limit - 1);

    if (format === "micro" || format === "reels") {
      dbQuery = dbQuery.eq("media_type", "video");
    } else if (format === "lessons") {
      dbQuery = dbQuery.neq("media_type", "video");
    }

    if (query) {
      const escaped = query.replace(/[,()%_"'\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
      if (escaped) {
        const { data: areaMatches } = await db
          .from("education_areas")
          .select("id")
          .ilike("area_name", `%${escaped}%`)
          .limit(30);
        const areaIds = (areaMatches ?? []).map((a) => (a as { id: number }).id).filter((id) => Number.isFinite(id));
        const clauses = [
          `caption.ilike.%${escaped}%`,
          `title.ilike.%${escaped}%`,
          `city.ilike.%${escaped}%`,
          `district.ilike.%${escaped}%`,
        ];
        if (areaIds.length > 0) {
          clauses.push(`area_id.in.(${areaIds.join(",")})`);
        }
        dbQuery = dbQuery.or(clauses.join(","));
      }
    }

    const { data, error } = await dbQuery;
    if (error) {
      console.error("[EXPLORE_QUERY_ERROR]", error);
      return NextResponse.json({ error: "Keşfet içerikleri şu anda yüklenemedi." }, { status: 500 });
    }

    const rows = (data ?? []) as Array<{
      id: string;
      title: string | null;
      caption: string;
      media_url: string | null;
      media_type: string;
    }>;

    // Quiz ve yazılıya hazırlık gönderileri Keşfet'e düşmez; yalnızca öğrencilerin Quiz/Yazılı alanında yer alır.
    const quizOrExamPattern = /\b(quiz|yazılı|yazili|açık uçlu|sınav provası|ortak yazılı)\b/i;
    const filteredRows = rows.filter(
      (post) => !quizOrExamPattern.test(post.title ?? "") && !quizOrExamPattern.test(post.caption ?? ""),
    );

    const tiles = filteredRows.map((post, i) => {
      const globalIdx = offset + i;
      return {
        id: post.id,
        title: post.caption.slice(0, 36) || post.title || "Post",
        span: globalIdx % 5 === 0 ? "h-[16rem]" : globalIdx % 3 === 0 ? "h-[13rem]" : "h-[9rem]",
        color:
          globalIdx % 3 === 0
            ? "from-crystal to-fuchsia-500"
            : globalIdx % 3 === 1
              ? "from-emerald-500 to-teal-500"
              : "from-amber-400 to-orange-500",
        href: `/post/${post.id}?feed=explore`,
        mediaUrl: post.media_url,
        mediaType: post.media_type,
      };
    });

    return NextResponse.json(
      {
        tiles,
        hasMore: rows.length === limit,
        nextOffset: offset + rows.length,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      },
    );
  } catch (err) {
    console.error("[EXPLORE_UNEXPECTED_ERROR]", err);
    return NextResponse.json({ error: "Keşfet içerikleri şu anda yüklenemedi." }, { status: 500 });
  }
}
