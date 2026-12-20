import { NextResponse } from "next/server";
import { z } from "zod";

import { requirePlatformAdmin } from "@/lib/domain/admin-auth";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";

const approveAdSchema = z.object({
  postId: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
  rejectReason: z.string().trim().max(500).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await requirePlatformAdmin();
    if ("error" in auth) return auth.error;
    
    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? auth.supabase;

    const parsed = approveAdSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) {
      return NextResponse.json({ error: "Geçersiz parametre" }, { status: 400 });
    }
    const body = parsed.data;

    const newStatus = body.action === "approve" ? "active" : "rejected";

    const { error: updateErr } = await (dbClient
      .from("social_posts") as unknown as { update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<{ error: unknown }> } })
      .update({
        sponsored_status: newStatus,
        sponsored_disclosure: body.action === "reject" ? body.rejectReason || "Admin tarafından reddedildi" : null,
      })
      .eq("id", body.postId);

    if (updateErr) {
      return NextResponse.json({ error: "Reklam durumu güncellenemedi" }, { status: 500 });
    }

    return NextResponse.json({
      data: {
        postId: body.postId,
        status: newStatus,
        message: body.action === "approve" ? "Reklam onaylandı ve yayına alındı!" : "Reklam reddedildi.",
      },
    });
  } catch (err) {
    console.error("[ADMIN_ADS_APPROVE_ERROR]", err);
    return NextResponse.json({ error: "Sunucu hatası" }, { status: 500 });
  }
}
