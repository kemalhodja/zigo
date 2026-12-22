import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import { assertModeratedTextAsync } from "@/lib/domain/moderation";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { sendPushToUser, sendPushToUsers } from "@/lib/server/onesignal";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

const followupSchema = z.object({
  questionId: z.string().uuid(),
  message: z.string().trim().min(3, "Mesaj en az 3 karakter olmalı.").max(2000),
  videoUrl: z.string().trim().max(1000).nullable().optional(),
  audioUrl: z.string().trim().max(1000).nullable().optional(),
  mediaDurationSec: z.number().int().nonnegative().nullable().optional(),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Giriş yapmanız gerekiyor." }, { status: 401 });
    }

    const parsed = followupSchema.parse(await request.json());
    const cleanMessage = await assertModeratedTextAsync(parsed.message);

    const { data: question, error: qErr } = await asUntyped(supabase)
      .from("questions")
      .select("id, author_id, claimed_by, is_resolved, title, answers(teacher_id)")
      .eq("id", parsed.questionId)
      .maybeSingle();

    if (qErr) throw qErr;
    if (!question) {
      return NextResponse.json({ error: "Soru bulunamadı." }, { status: 404 });
    }

    const qRow = question as {
      id: string;
      author_id: string;
      claimed_by: string | null;
      is_resolved: boolean;
      title: string;
      answers?: Array<{ teacher_id: string }>;
    };

    const answerTeacherIds = Array.from(
      new Set((qRow.answers ?? []).map((a) => a.teacher_id).filter(Boolean)),
    );

    const isStudentAuthor = qRow.author_id === profile.id;
    const isSolvingTeacher =
      profile.role === "teacher" &&
      Boolean(profile.is_verified) &&
      (answerTeacherIds.includes(profile.id) || qRow.claimed_by === profile.id);

    if (!isStudentAuthor && !isSolvingTeacher) {
      return NextResponse.json(
        { error: "Bu sorunun takip mesajlarına yalnızca soruyu soran öğrenci ve çözen öğretmen katılabilir." },
        { status: 403 },
      );
    }

    if (isStudentAuthor && answerTeacherIds.length === 0) {
      return NextResponse.json(
        { error: "Takip sorusu sorabilmek için öğretmenin ilk çözümü göndermesini bekleyin." },
        { status: 400 },
      );
    }

    const senderRole = isSolvingTeacher
      ? "teacher"
      : profile.role === "parent"
        ? "parent"
        : "student";

    const { data: inserted, error: insErr } = await asUntyped(supabase)
      .from("question_followups")
      .insert({
        question_id: qRow.id,
        sender_id: profile.id,
        sender_role: senderRole,
        message: cleanMessage,
        video_url: isSolvingTeacher ? parsed.videoUrl ?? null : null,
        audio_url: isSolvingTeacher ? parsed.audioUrl ?? null : null,
        media_duration_sec: isSolvingTeacher ? parsed.mediaDurationSec ?? null : null,
      })
      .select("*")
      .single();

    if (insErr) throw insErr;

    const admin = createAdminClient();
    const updater = admin ?? supabase;

    // Student follow-up marks followup_pending=true; teacher reply clears it.
    await asUntyped(updater)
      .from("questions")
      .update({ followup_pending: !isSolvingTeacher })
      .eq("id", qRow.id);

    if (admin) {
      try {
        if (isSolvingTeacher) {
          await asUntyped(admin).from("notifications").insert({
            user_id: qRow.author_id,
            actor_id: profile.id,
            kind: "system",
            question_id: qRow.id,
            message: `Öğretmeniniz Akıllı Tahta'daki takip sorunuza yanıt verdi: ${qRow.title}`,
          });
          void sendPushToUser(qRow.author_id, {
            title: "Öğretmeniniz Yanıt Verdi 💬",
            message: `"${qRow.title}" takip sorunuza yanıt geldi.`,
            url: `/board?questionId=${qRow.id}`,
          });
        } else {
          const targetTeachers = answerTeacherIds.length > 0
            ? answerTeacherIds
            : qRow.claimed_by
              ? [qRow.claimed_by]
              : [];
          if (targetTeachers.length > 0) {
            await asUntyped(admin).from("notifications").insert(
              targetTeachers.map((tid) => ({
                user_id: tid,
                actor_id: profile.id,
                kind: "system",
                question_id: qRow.id,
                message: `Öğrenciniz Akıllı Tahta çözümünüzle ilgili takip sorusu sordu (yanıt zorunlu): ${qRow.title}`,
              })),
            );
            void sendPushToUsers(targetTeachers, {
              title: "Öğrenci Takip Sorusu (Yanıt Zorunlu) ⚠️",
              message: `"${qRow.title}" çözümünüzle ilgili soru soruldu.`,
              url: `/board?questionId=${qRow.id}`,
            });
          }
        }
      } catch {
        // Best-effort notification
      }
    }

    return NextResponse.json({ data: inserted }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Takip mesajı en az 3 karakter olmalıdır." },
        { status: 400 },
      );
    }
    return respondWithDomainError(error, "Takip mesajı gönderilemedi.");
  }
}
