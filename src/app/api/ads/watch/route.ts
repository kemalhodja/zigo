/**
 * POST /api/ads/watch
 *
 * Permanently disabled under Zigo's No-Ads Policy (AGENTS.md §1).
 */

import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Zigo platformunda ödüllü veya üçüncü taraf reklam bulunmamaktadır." },
    { status: 410 },
  );
}
