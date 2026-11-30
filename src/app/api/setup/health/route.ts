import { APP_VERSION } from "@/lib/app-links";
import { hasSupabaseEnv } from "@/lib/config";
import { isCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getLiveGates } from "@/lib/domain/live-gates";
import { MIGRATION_TARGET } from "@/lib/domain/migration-target";
import { isPushConfigured } from "@/lib/domain/push-notifications";
import { isAdaptiveStreamingEnabled } from "@/lib/domain/video-delivery";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    if (process.env.NODE_ENV === "production" && hasSupabaseEnv()) {
      const supabase = await createClient();
      const isAdmin = await isCurrentUserPlatformAdmin(supabase);
      if (!isAdmin) {
        return Response.json({ error: "Admin access required in production." }, { status: 403 });
      }
    }

    const report = await getLiveGates();
    const videoCdnConfigured = Boolean(process.env.NEXT_PUBLIC_VIDEO_CDN_BASE?.trim());
    const pushConfigured = isPushConfigured();

    return Response.json({
      data: {
        ...report,
        appVersion: APP_VERSION,
        migrationTarget: MIGRATION_TARGET,
        complianceEnabled: true,
        videoCdnConfigured,
        videoHlsEnabled: isAdaptiveStreamingEnabled(),
        pushConfigured,
        status: report.readyCount === report.totalCount && report.totalCount > 0 ? "healthy" : "degraded",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Live gate probe failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
