import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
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
    return Response.json({ error: "Odaklanma oturumları yalnızca öğrenci hesapları içindir." }, { status: 403 });
  }

  const body = await request.json();
  const sessionId = body?.sessionId;

  if (!sessionId || typeof sessionId !== "string") {
    return Response.json({ error: "sessionId is required" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("complete_focus_session", {
    p_session_id: sessionId,
  });

  if (error) {
    console.error("[FOCUS_COMPLETE_RPC_ERROR]", error.message);
    return Response.json({ error: "Odaklanma oturumu tamamlanamadı." }, { status: 400 });
  }

  return Response.json(data?.[0] ?? null);
}