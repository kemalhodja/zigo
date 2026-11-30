/**
 * POST /api/ads/upgrade
 *
 * Permanently disabled: Zigo Plus upgrades must go through verified billing
 * (Google Play Billing, approved Havale/EFT, or platform admin grant).
 */

import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Doğrudan abonelik yükseltme devre dışıdır. Lütfen abonelik ekranını kullanın." },
    { status: 410 },
  );
}