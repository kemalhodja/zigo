import { NextResponse } from "next/server";
import { z } from "zod";

import { RateLimitExceededError, respondWithDomainError } from "@/lib/domain/api-errors";
import { getCurrentProfile, getUserInterestAreaIds } from "@/lib/domain/profiles";
import { createQuestion, getMatchedQuestions } from "@/lib/domain/questions";
import { sendPushToUsers } from "@/lib/server/onesignal";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const questionId = searchParams.get("questionId");
    const mineMode = searchParams.get("mine");
    const snapMode = searchParams.get("snap");

    if (questionId) {
      const validId = z.string().uuid().safeParse(questionId);
      if (!validId.success) {
        return NextResponse.json({ error: "Geçersiz soru kimliği." }, { status: 400 });
      }
      const { data, error } = await asUntyped(supabase).rpc("get_question_with_answers", {
        p_question_id: validId.data,
      });
      if (error) {
        return NextResponse.json({ error: "Soru detayı alınamadı." }, { status: 500 });
      }
      return NextResponse.json({ data });
    }

    if (mineMode === "1" || mineMode === "true") {
      const { data, error } = await asUntyped(supabase)
        .from("questions")
        .select(`
          id,
          author_id,
          area_id,
          grade_level,
          subject,
          topic,
          title,
          description,
          image_url,
          wants_video_solution,
          is_resolved,
          claimed_by,
          claimed_at,
          claim_expires_at,
          followup_pending,
          created_at,
          answers(
            id,
            teacher_id,
            content,
            video_url,
            audio_url,
            media_duration_sec,
            created_at,
            teacher:users!teacher_id(full_name, avatar_url, is_verified)
          )
        `)
        .eq("author_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);

      if (error) {
        return NextResponse.json({ error: "Sorularınız alınamadı." }, { status: 500 });
      }

      return NextResponse.json({ data: data ?? [] });
    }

    if (snapMode === "1" || snapMode === "true") {
      // Automatically release any expired 20-minute claims and notify branch teachers
      try {
        const { data: releasedRows } = await asUntyped(supabase).rpc("release_expired_board_claims");
        const admin = createAdminClient();
        if (admin && Array.isArray(releasedRows) && releasedRows.length > 0) {
          for (const rel of releasedRows as Array<{
            id: string;
            area_id: number;
            grade_level?: string | null;
            subject?: string | null;
            topic?: string | null;
            title: string;
            author_id: string;
          }>) {
            const { data: branchUsers } = await admin
              .from("user_interests")
              .select("user_id")
              .eq("area_id", rel.area_id)
              .limit(100);
            const teacherIds = Array.from(
              new Set((branchUsers ?? []).map((u) => u.user_id).filter((id) => id && id !== rel.author_id)),
            );
            if (teacherIds.length > 0) {
              const { data: verified } = await admin
                .from("users")
                .select("id")
                .in("id", teacherIds)
                .eq("role", "teacher")
                .eq("is_verified", true)
                .limit(30);
              const verifiedIds = (verified ?? []).map((v) => v.id);
              if (verifiedIds.length > 0) {
                const msg = `20 dk süre dolduğu için soru yeniden açıldı [${rel.grade_level ?? ""} · ${rel.subject ?? ""} · ${rel.topic ?? ""}]: ${rel.title}`;
                await asUntyped(admin).from("notifications").insert(
                  verifiedIds.map((tid) => ({
                    user_id: tid,
                    actor_id: rel.author_id,
                    kind: "system",
                    question_id: rel.id,
                    message: msg,
                  })),
                );
                void sendPushToUsers(verifiedIds, {
                  title: "Akıllı Tahta'da Açık Soru ⏰",
                  message: msg,
                  url: `/board?questionId=${rel.id}`,
                });
              }
            }
          }
        }
      } catch {
        // Claim release is best-effort
      }

      const areaParam = searchParams.get("areaId");
      const requestedAreaId = areaParam ? Number(areaParam) : null;

      if (profile.role === "teacher") {
        const teacherAreaIds = await getUserInterestAreaIds(supabase, profile.id);
        if (teacherAreaIds.length === 0) {
          return NextResponse.json({ data: [] });
        }
        const scopedAreaIds =
          requestedAreaId && teacherAreaIds.includes(requestedAreaId)
            ? [requestedAreaId]
            : teacherAreaIds;

        const { data, error } = await asUntyped(supabase)
          .from("questions")
          .select(`
            id,
            author_id,
            area_id,
            grade_level,
            subject,
            topic,
            title,
            description,
            image_url,
            is_resolved,
            claimed_by,
            claimed_at,
            claim_expires_at,
            followup_pending,
            created_at,
            author:users!author_id(full_name, avatar_url),
            answers(id, teacher_id)
          `)
          .in("area_id", scopedAreaIds)
          .order("followup_pending", { ascending: false })
          .order("is_resolved", { ascending: true })
          .order("created_at", { ascending: false })
          .limit(40);

        if (error) {
          return NextResponse.json({ error: "Sorular alınamadı." }, { status: 500 });
        }

        const mapped = ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          ...row,
          author_name: (row.author as { full_name?: string | null } | null)?.full_name ?? null,
          answer_count: Array.isArray(row.answers) ? row.answers.length : 0,
        }));
        return NextResponse.json({ data: mapped });
      }

      // Students and parents see only their own questions in Akıllı Tahta
      let query = asUntyped(supabase)
        .from("questions")
        .select(`
          id,
          author_id,
          area_id,
          grade_level,
          subject,
          topic,
          title,
          description,
          image_url,
          wants_video_solution,
          is_resolved,
          claimed_by,
          claimed_at,
          claim_expires_at,
          followup_pending,
          created_at,
          answers(id)
        `)
        .eq("author_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(40);

      if (requestedAreaId) {
        query = query.eq("area_id", requestedAreaId);
      }

      const { data, error } = await query;
      if (error) {
        return NextResponse.json({ error: "Sorularınız alınamadı." }, { status: 500 });
      }

      const mapped = ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
        ...row,
        author_name: profile.full_name ?? null,
        answer_count: Array.isArray(row.answers) ? row.answers.length : 0,
      }));
      return NextResponse.json({ data: mapped });
    }

    const questions = await getMatchedQuestions(supabase, profile.id);
    return NextResponse.json({ data: questions });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Questions could not be loaded.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (profile.role === "teacher") {
      return NextResponse.json({ error: "Teachers answer questions instead of asking them." }, { status: 403 });
    }

    const rateLimit = await checkRateLimitAsync(`question:${profile.id}`, 8, 60 * 60_000);
    if (!rateLimit.allowed) {
      throw new RateLimitExceededError(
        "Çok fazla soru gönderdin. Bir süre bekleyip tekrar dene.",
        rateLimit.retryAfterSeconds,
      );
    }

    const body = (await request.json()) as {
      areaId?: unknown;
      gradeLevel?: unknown;
      topic?: unknown;
      title?: unknown;
      description?: unknown;
      imageUrl?: string | null;
      wantsVideoSolution?: unknown;
    };

    const areaId = Number(body.areaId);
    const gradeLevel = typeof body.gradeLevel === "string" ? body.gradeLevel.trim() : "";
    const topic = typeof body.topic === "string" ? body.topic.trim() : "";
    const wantsVideoSolution = Boolean(body.wantsVideoSolution);

    if (!Number.isInteger(areaId) || areaId <= 0 || gradeLevel.length < 2 || topic.length < 2) {
      return NextResponse.json(
        { error: "Soru göndermek için Sınıf, Ders ve Konu etiketlerinin tamamını girmelisiniz." },
        { status: 400 },
      );
    }

    const { data: areaRow } = await supabase
      .from("education_areas")
      .select("id, area_name")
      .eq("id", areaId)
      .maybeSingle();

    if (!areaRow) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir ders / branş seçin." },
        { status: 400 },
      );
    }

    const subjectName = areaRow.area_name;

    const question = await createQuestion(supabase, {
      authorId: profile.id,
      areaId,
      gradeLevel,
      subject: subjectName,
      topic,
      title: String(body.title ?? ""),
      description: String(body.description ?? ""),
      imageUrl: body.imageUrl || null,
      wantsVideoSolution,
    });

    // Notify ONLY verified teachers assigned to this branch (`areaId`)
    const admin = createAdminClient();
    const createdQuestionId = (question as { id?: string } | null)?.id ?? null;
    if (admin && createdQuestionId) {
      try {
        const { data: branchUsers } = await admin
          .from("user_interests")
          .select("user_id")
          .eq("area_id", areaId)
          .limit(200);

        const candidateIds = Array.from(
          new Set((branchUsers ?? []).map((u) => u.user_id).filter((id) => id && id !== profile.id)),
        );

        if (candidateIds.length > 0) {
          const { data: verifiedTeachers } = await admin
            .from("users")
            .select("id")
            .in("id", candidateIds)
            .eq("role", "teacher")
            .eq("is_verified", true)
            .limit(50);

          const notifRows = (verifiedTeachers ?? []).map((t) => ({
            user_id: t.id,
            actor_id: profile.id,
            kind: "system",
            question_id: createdQuestionId,
            message: `Akıllı Tahta'da yeni soru [${gradeLevel} · ${subjectName} · ${topic}]${wantsVideoSolution ? " (Videolu çözüm istendi)" : ""}: ${String(body.title ?? "").trim()}`,
          }));

          if (notifRows.length > 0) {
            await asUntyped(admin).from("notifications").insert(notifRows);
            void sendPushToUsers(
              (verifiedTeachers ?? []).map((t) => t.id),
              {
                title: "Akıllı Tahta'da Yeni Soru ✏️",
                message: `[${gradeLevel} · ${subjectName} · ${topic}] ${String(body.title ?? "").trim()}`,
                url: `/board?questionId=${createdQuestionId}`,
              },
            );
          }
        }
      } catch {
        // Notification fan-out is best-effort
      }
    }

    return NextResponse.json({ data: question }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error:
            "Lütfen Sınıf, Ders, Konu etiketlerini doldurun ve en az 3 karakter başlık ile 5 karakter açıklama yazın.",
        },
        { status: 400 },
      );
    }

    return respondWithDomainError(error, "Question could not be created.");
  }
}
