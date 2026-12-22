import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { sendPushToUser } from "@/lib/server/onesignal";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

const rateSchema = z.object({
  answerId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Giriş yapmanız gerekiyor." }, { status: 401 });
    }

    const parsed = rateSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz puanlama isteği (1–5 arası yıldız seçin)." }, { status: 400 });
    }

    const admin = createAdminClient();
    const db = admin ?? supabase;

    const { data: answerRow, error: ansErr } = await asUntyped(db)
      .from("answers")
      .select("id, question_id, teacher_id")
      .eq("id", parsed.data.answerId)
      .maybeSingle();

    if (ansErr) throw ansErr;
    if (!answerRow) {
      return NextResponse.json({ error: "Çözüm bulunamadı." }, { status: 404 });
    }

    const ans = answerRow as { id: string; question_id: string; teacher_id: string };

    const { data: questionRow, error: qErr } = await asUntyped(db)
      .from("questions")
      .select("id, author_id, title")
      .eq("id", ans.question_id)
      .maybeSingle();

    if (qErr) throw qErr;
    const q = questionRow as { id: string; author_id: string; title: string } | null;

    if (!q || q.author_id !== profile.id) {
      return NextResponse.json(
        { error: "Yalnızca soruyu soran öğrenci çözümü onaylayıp puanlayabilir." },
        { status: 403 },
      );
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updErr } = await asUntyped(db)
      .from("answers")
      .update({
        student_rating: parsed.data.rating,
        student_understood_at: nowIso,
      })
      .eq("id", ans.id)
      .select("id, student_rating, student_understood_at")
      .single();

    if (updErr) throw updErr;

    if (admin && ans.teacher_id !== profile.id) {
      try {
        await asUntyped(admin).from("notifications").insert({
          user_id: ans.teacher_id,
          actor_id: profile.id,
          kind: "system",
          question_id: q.id,
          message: `Öğrenciniz çözümünüzü "${q.title}" için anladı ve ${parsed.data.rating}⭐ verdi!`,
        });
        void sendPushToUser(ans.teacher_id, {
          title: "Çözümünüz Puanlandı ⭐",
          message: `Öğrenciniz "${q.title}" çözümünüzü anladı (${parsed.data.rating}/5 ⭐).`,
          url: `/board?questionId=${q.id}`,
        });
      } catch {
        // Best-effort notification
      }
    }

    return NextResponse.json({ data: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Puanlama kaydedilemedi.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
