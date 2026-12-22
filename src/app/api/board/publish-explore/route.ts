import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createSocialPost } from "@/lib/domain/social";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

const publishSchema = z.object({
  answerId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Giriş yapmanız gerekiyor." }, { status: 401 });
    }

    if (profile.role !== "teacher" || !profile.is_verified) {
      return NextResponse.json(
        { error: "Yalnızca onaylı öğretmenler çözümlerini Keşfet'te paylaşabilir." },
        { status: 403 },
      );
    }

    const parsed = publishSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz çözüm kimliği." }, { status: 400 });
    }

    const { data: answerRow, error: ansErr } = await asUntyped(supabase)
      .from("answers")
      .select("id, question_id, teacher_id, content, video_url, published_post_id")
      .eq("id", parsed.data.answerId)
      .maybeSingle();

    if (ansErr) throw ansErr;
    if (!answerRow) {
      return NextResponse.json({ error: "Çözüm bulunamadı." }, { status: 404 });
    }

    const ans = answerRow as {
      id: string;
      question_id: string;
      teacher_id: string;
      content: string;
      video_url: string | null;
      published_post_id: string | null;
    };

    if (ans.teacher_id !== profile.id) {
      return NextResponse.json({ error: "Yalnızca kendi çözümünüzü paylaşabilirsiniz." }, { status: 403 });
    }

    if (ans.published_post_id) {
      return NextResponse.json({ data: { postId: ans.published_post_id, alreadyPublished: true } });
    }

    if (!ans.video_url) {
      return NextResponse.json(
        { error: "Keşfet'te paylaşmak için videolu tahta çözümü gereklidir." },
        { status: 400 },
      );
    }

    const { data: questionRow, error: qErr } = await asUntyped(supabase)
      .from("questions")
      .select("id, area_id, grade_level, subject, topic, title")
      .eq("id", ans.question_id)
      .maybeSingle();

    if (qErr) throw qErr;
    const q = questionRow as {
      id: string;
      area_id: number;
      grade_level: string | null;
      subject: string | null;
      topic: string | null;
      title: string;
    } | null;

    if (!q) {
      return NextResponse.json({ error: "İlgili soru bulunamadı." }, { status: 404 });
    }

    // Student identity is NEVER included — only subject/grade/topic & teacher explanation
    const tagLine = [q.grade_level, q.subject, q.topic].filter(Boolean).join(" · ");
    const caption = `${tagLine ? `[${tagLine}] ` : ""}${q.title}\n\n${ans.content}`;

    const post = await createSocialPost(supabase, {
      authorId: profile.id,
      areaId: q.area_id,
      title: q.title,
      caption,
      mediaUrl: ans.video_url,
      mediaType: "video",
      isReel: true,
      postType: "micro",
      targetGrade: q.grade_level ?? null,
      targetAudience: "all",
    });

    const postId = (post as { id?: string } | null)?.id ?? null;
    if (postId) {
      const admin = createAdminClient();
      const db = admin ?? supabase;
      await asUntyped(db)
        .from("answers")
        .update({ published_post_id: postId })
        .eq("id", ans.id);
    }

    return NextResponse.json({ data: { postId } }, { status: 201 });
  } catch (error) {
    return respondWithDomainError(error, "Çözüm Keşfet'te paylaşılamadı.");
  }
}
