import { NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { asUntyped } from "@/lib/supabase/helpers";
import { createClient } from "@/lib/supabase/server";

const claimSchema = z.object({
  questionId: z.string().uuid(),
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
        { error: "Yalnızca onaylı öğretmenler soru kabul edebilir." },
        { status: 403 },
      );
    }

    const parsed = claimSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz soru kimliği." }, { status: 400 });
    }

    const { data, error } = await asUntyped(supabase).rpc("claim_board_question", {
      p_question_id: parsed.data.questionId,
    });

    if (error) {
      const msg = error.message || "Soru kabul edilemedi.";
      const status = msg.includes("takip sorusu") || msg.includes("başka bir öğretmen") || msg.includes("çözülmüş")
        ? 409
        : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    return NextResponse.json({ data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Soru kabul edilemedi.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
