/**
 * GET /api/ads/gate
 *
 * No-Ads Policy: Zigo never requires watching ads to unlock actions.
 */

import { NextResponse } from "next/server";

import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json({
      gateRequired: false,
      reason: "no_ads_policy",
      userId: profile.id,
    });
  } catch (error) {
    console.error("Error checking ad gate:", error);
    return NextResponse.json({ error: "Failed to check ad gate" }, { status: 500 });
  }
}
