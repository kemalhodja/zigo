import { NextResponse } from "next/server";

import { requirePlatformAdmin } from "@/lib/domain/admin-auth";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";

export async function GET() {
  try {
    const auth = await requirePlatformAdmin();
    if ("error" in auth) return auth.error;
    
    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? auth.supabase;

    const { data, error } = await dbClient
      .from("social_posts")
      .select(`
        id,
        author_id,
        caption,
        title,
        media_url,
        media_type,
        target_audience,
        created_at,
        author:author_id (
          id,
          full_name,
          email,
          role,
          avatar_url,
          city,
          is_verified,
          is_premium
        )
      `)
      .eq("sponsored_status", "pending")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: "Veriler çekilemedi" }, { status: 500 });
    }

    const formatted = (data ?? []).map((row: Record<string, unknown>) => {
      const author = row.author as unknown as {
        id?: string;
        full_name?: string;
        email?: string;
        role?: string;
        avatar_url?: string | null;
        city?: string | null;
        is_verified?: boolean;
        is_premium?: boolean;
      } | null;

      return {
        id: row.id,
        author_id: (author?.id ?? row.author_id ?? null) as string | null,
        author_name: author?.full_name ?? "Kullanıcı",
        author_email: author?.email ?? null,
        author_role: author?.role ?? null,
        author_avatar_url: author?.avatar_url ?? null,
        author_city: author?.city ?? null,
        author_is_verified: Boolean(author?.is_verified),
        author_is_premium: Boolean(author?.is_premium),
        title: row.title,
        caption: row.caption,
        media_url: row.media_url,
        media_type: row.media_type,
        target_audience: row.target_audience,
        city: author?.city ?? null,
        district: null,
        created_at: row.created_at,
      };
    });

    return NextResponse.json({ data: formatted });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sunucu hatası" },
      { status: 500 },
    );
  }
}
