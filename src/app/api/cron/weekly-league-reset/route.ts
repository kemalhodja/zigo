import { NextResponse } from "next/server";

import { isAuthorizedCronRequest } from "@/lib/server/cron-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { asUntyped } from "@/lib/supabase/helpers";

export const dynamic = "force-dynamic";

/**
 * Weekly League Reset Cron.
 * Runs every Sunday at 23:59 UTC (or Monday 00:00 UTC).
 * 1. Syncs remaining points for the current week.
 * 2. Processes promotions (top 5 move up) & relegations (bottom 5 move down).
 */
async function handleLeagueReset(request: Request) {
  try {
    const auth = isAuthorizedCronRequest(request);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }

    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json({ error: "Service role key missing" }, { status: 500 });
    }

    // 1. Sync points for the week
    const { error: syncError } = await asUntyped(admin).rpc("sync_weekly_league_points");
    if (syncError) {
      console.error("[CRON] sync_weekly_league_points error:", syncError);
    }

    // 2. Process promotions & relegations
    const { error: promoError } = await asUntyped(admin).rpc("process_weekly_promotions_relegations");
    if (promoError) {
      console.error("[CRON] process_weekly_promotions_relegations error:", promoError);
      return NextResponse.json({ error: "Haftalık lig terfi/küme düşme işlemi başarısız oldu." }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Haftalık ligler başarıyla sıfırlandı ve terfiler/küme düşmeler işlendi.",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[CRON] weekly-league-reset unexpected error:", error);
    return NextResponse.json({ error: "Haftalık lig sıfırlama işlemi başarısız oldu." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return handleLeagueReset(request);
}

export async function POST(request: Request) {
  return handleLeagueReset(request);
}
