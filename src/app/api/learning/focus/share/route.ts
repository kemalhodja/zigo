import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { assertSafeStudentTextAsync } from "@/lib/domain/moderation";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = await tryIsCurrentUserPlatformAdmin(supabase);
  if (!isAdmin && profile.role !== "student") {
    return Response.json({ error: "Çalışma anı paylaşımı yalnızca öğrenci hesapları içindir." }, { status: 403 });
  }

  const body = await request.json();
  const sessionId = body?.sessionId;
  const caption = body?.caption ?? null;

  if (!sessionId || typeof sessionId !== "string") {
    return Response.json({ error: "sessionId is required" }, { status: 400 });
  }

  if (caption && typeof caption === "string") {
    try {
      await assertSafeStudentTextAsync(caption);
    } catch {
      return Response.json({ error: "Lütfen uygun bir açıklama girin." }, { status: 400 });
    }
  }

  const { data, error } = await supabase.rpc("share_study_moment", {
    p_session_id: sessionId,
    p_caption: caption,
  });

  if (error) {
    console.error("[FOCUS_SHARE_RPC_ERROR]", error.message);
    return Response.json({ error: "Çalışma anı paylaşılamadı." }, { status: 400 });
  }

  return Response.json(data);
}