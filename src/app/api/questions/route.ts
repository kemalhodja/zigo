import { NextResponse } from "next/server";
import { z } from "zod";

import { RateLimitExceededError, respondWithDomainError } from "@/lib/domain/api-errors";
import { getCurrentProfile, getUserInterestAreaIds } from "@/lib/domain/profiles";
import { createQuestion, getMatchedQuestions } from "@/lib/domain/questions";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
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
          title,
          description,
          image_url,
          is_resolved,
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
        .limit(30);

      if (error) {
        return NextResponse.json({ error: "Sorularınız alınamadı." }, { status: 500 });
      }

      return NextResponse.json({ data: data ?? [] });
    }

    if (snapMode === "1" || snapMode === "true") {
      const areaParam = searchParams.get("areaId");
      const areaId = areaParam ? Number(areaParam) : null;
      const { data, error } = await asUntyped(supabase).rpc("get_snap_questions", {
        p_area_id: areaId,
        p_limit: 30,
      });

      if (error) {
        return NextResponse.json({ error: "Sorular alınamadı." }, { status: 500 });
      }

      return NextResponse.json({ data });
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

    const body = await request.json();
    const areaId = Number(body.areaId);
    const areaIds = await getUserInterestAreaIds(supabase, profile.id);

    if (areaIds.length > 0 && !areaIds.includes(areaId)) {
      const { data: validArea } = await supabase
        .from("education_areas")
        .select("id")
        .eq("id", areaId)
        .maybeSingle();
      if (!validArea) {
        return NextResponse.json(
          { error: "Lütfen geçerli bir ders / branş seçin." },
          { status: 400 },
        );
      }
    } else if (!Number.isInteger(areaId) || areaId <= 0) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir ders / branş seçin." },
        { status: 400 },
      );
    }

    const question = await createQuestion(supabase, {
      authorId: profile.id,
      areaId,
      title: body.title,
      description: body.description,
      imageUrl: body.imageUrl || null,
    });

    return NextResponse.json({ data: question }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error:
            "Choose a valid education area, add a title of at least 3 characters and details of at least 5 characters.",
        },
        { status: 400 },
      );
    }

    return respondWithDomainError(error, "Question could not be created.");
  }
}
