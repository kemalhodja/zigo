import { NextResponse } from "next/server";
import { z } from "zod";

import { respondWithDomainError } from "@/lib/domain/api-errors";
import { getCurrentProfile, getUserInterestAreaIds } from "@/lib/domain/profiles";
import { createTeacherAnswer } from "@/lib/domain/questions";
import { sendPushToUser } from "@/lib/server/onesignal";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (profile.role !== "teacher" || !profile.is_verified) {
      return NextResponse.json({ error: "Only verified teachers can answer questions." }, { status: 403 });
    }

    const rateLimit = await checkRateLimitAsync(`answers-create:${profile.id}`, 20, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Çok sık yanıt gönderdin. Lütfen biraz bekle.", code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
      );
    }

    const body = await request.json();
    const { data: question, error: questionError } = await supabase
      .from("questions")
      .select("area_id, author_id, title, is_resolved, claimed_by, claimed_at, claim_expires_at, created_at")
      .eq("id", body.questionId)
      .maybeSingle();

    if (questionError) throw questionError;
    if (!question) {
      return NextResponse.json({ error: "Question was not found." }, { status: 404 });
    }

    const qMeta = question as unknown as {
      area_id: number | null;
      author_id?: string | null;
      title?: string | null;
      is_resolved?: boolean | null;
      claimed_by?: string | null;
      claimed_at?: string | null;
      claim_expires_at?: string | null;
      created_at?: string | null;
    };

    if (qMeta.is_resolved) {
      return NextResponse.json({ error: "Bu soru zaten çözülmüş." }, { status: 409 });
    }

    if (
      qMeta.claimed_by &&
      qMeta.claimed_by !== profile.id &&
      qMeta.claim_expires_at &&
      new Date(qMeta.claim_expires_at).getTime() > Date.now()
    ) {
      return NextResponse.json(
        { error: "Bu soru şu anda başka bir öğretmen tarafından çözülüyor." },
        { status: 409 },
      );
    }

    const areaIds = await getUserInterestAreaIds(supabase, profile.id);
    if (!areaIds.includes(qMeta.area_id ?? 0)) {
      return NextResponse.json(
        { error: "Yalnızca profilinizde tanımlı branşlardaki soruları yanıtlayabilirsiniz." },
        { status: 403 },
      );
    }

    const answer = await createTeacherAnswer(supabase, {
      teacherId: profile.id,
      questionId: body.questionId,
      content: body.content,
      videoUrl: body.videoUrl || null,
      audioUrl: body.audioUrl || null,
      mediaDurationSec: typeof body.mediaDurationSec === "number" ? body.mediaDurationSec : null,
    });

    const startTimeIso = qMeta.claimed_at || qMeta.created_at;
    const answerId = (answer as { id?: string } | null)?.id ?? null;
    const admin = createAdminClient();
    if (admin && answerId && startTimeIso) {
      const diffMins = Math.max(
        1,
        Math.round((Date.now() - new Date(startTimeIso).getTime()) / 60_000),
      );
      await asUntyped(admin)
        .from("answers")
        .update({ solve_duration_minutes: diffMins })
        .eq("id", answerId);
    }

    if (qMeta.author_id && qMeta.author_id !== profile.id) {
      if (admin) {
        try {
          await asUntyped(admin).from("notifications").insert({
            user_id: qMeta.author_id,
            actor_id: profile.id,
            kind: "system",
            question_id: body.questionId,
            message: `Akıllı Tahta sorunuz çözüldü: ${qMeta.title ?? "Çözümü izlemek için dokunun."}`,
          });
          void sendPushToUser(qMeta.author_id, {
            title: "Sorunuz Çözüldü 🎬",
            message: `${qMeta.title ?? "Akıllı Tahta"} çözümünüz hazır! İzlemek için dokunun.`,
            url: `/board?questionId=${body.questionId}`,
          });
        } catch {
          // Best-effort notification
        }
      }
    }

    return NextResponse.json({ data: answer }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Choose a valid question and write an answer of at least 10 characters." },
        { status: 400 },
      );
    }

    return respondWithDomainError(error, "Answer could not be created.");
  }
}
