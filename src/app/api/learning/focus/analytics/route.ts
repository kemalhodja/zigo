import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = await tryIsCurrentUserPlatformAdmin(supabase);
  if (!isAdmin && profile.role !== "student") {
    return Response.json({ error: "Odaklanma analizleri yalnızca öğrenci hesapları içindir." }, { status: 403 });
  }

  const { data, error } = await supabase.rpc("get_student_focus_analytics");

  if (error) {
    console.error("[FOCUS_ANALYTICS_RPC_ERROR]", error.message);
    return Response.json({ error: "Odaklanma analizleri alınamadı." }, { status: 400 });
  }

  return Response.json(data?.[0] ?? null);
}