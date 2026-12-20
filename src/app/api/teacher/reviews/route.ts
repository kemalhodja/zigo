import { type NextRequest, NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { createTeacherReviewSchema, getTeacherReviews, getTeacherReviewSummary, submitTeacherReview } from "@/lib/domain/teacher-reviews";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const teacherId = searchParams.get("teacherId");

    if (!teacherId) {
      return NextResponse.json({ error: "teacherId parametresi gereklidir." }, { status: 400 });
    }

    const supabase = await createClient();
    const [summary, reviews] = await Promise.all([
      getTeacherReviewSummary(supabase, teacherId),
      getTeacherReviews(supabase, teacherId),
    ]);

    return NextResponse.json({ data: { summary, reviews } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Yorumlar alınamadı." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const json = await req.json().catch(() => null);
    const parsed = createTeacherReviewSchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Geçersiz veri." }, { status: 400 });
    }

    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Yorum göndermek için giriş yapmalısınız." }, { status: 401 });
    }

    if (profile.role !== "parent" && profile.role !== "student") {
      return NextResponse.json({ error: "Yalnızca veliler ve öğrenciler öğretmen değerlendirebilir." }, { status: 403 });
    }

    if (profile.id === parsed.data.teacherId) {
      return NextResponse.json({ error: "Kendi profilinize değerlendirme yapamazsınız." }, { status: 400 });
    }

    // Verify existing educational/communication relationship with the teacher
    const [{ data: lessonRel }, { data: subRel }, { data: bidPosts }] = await Promise.all([
      asUntyped(supabase)
        .from("lesson_requests")
        .select("id")
        .or(`and(sender_id.eq.${profile.id},receiver_id.eq.${parsed.data.teacherId}),and(sender_id.eq.${parsed.data.teacherId},receiver_id.eq.${profile.id})`)
        .limit(1)
        .maybeSingle(),
      asUntyped(supabase)
        .from("creator_subscriptions")
        .select("id")
        .eq("subscriber_id", profile.id)
        .eq("creator_id", parsed.data.teacherId)
        .limit(1)
        .maybeSingle(),
      parsed.data.postId
        ? (async () => {
            const { data: ownPost } = await asUntyped(supabase)
              .from("private_lesson_posts")
              .select("id")
              .eq("id", parsed.data.postId)
              .eq("author_id", profile.id)
              .limit(1)
              .maybeSingle();
            if (!ownPost) return { data: null };
            return asUntyped(supabase)
              .from("private_lesson_bids")
              .select("id")
              .eq("post_id", parsed.data.postId)
              .eq("teacher_id", parsed.data.teacherId)
              .limit(1)
              .maybeSingle();
          })()
        : Promise.resolve({ data: null }),
    ]);

    if (!lessonRel && !subRel && !bidPosts) {
      return NextResponse.json(
        { error: "Değerlendirme yapabilmek için bu öğretmenle onaylanmış bir ders talebi veya aboneliğiniz olmalıdır." },
        { status: 403 },
      );
    }

    const review = await submitTeacherReview(supabase, parsed.data);

    return NextResponse.json({ data: review });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Yorum kaydedilemedi." },
      { status: 500 }
    );
  }
}
