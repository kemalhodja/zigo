import { NextResponse } from "next/server";

import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Canlı oda token servisi henüz üretimde yapılandırılmamış." },
        { status: 503 },
      );
    }

    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isAdmin = await tryIsCurrentUserPlatformAdmin(supabase);
    if (!isAdmin && profile.role !== "student") {
      return NextResponse.json(
        { error: "Canlı odak odaları yalnızca öğrenci hesapları içindir." },
        { status: 403 },
      );
    }

    const { roomId } = await request.json();

    if (!roomId || typeof roomId !== "string") {
      return NextResponse.json({ error: "Room ID is required" }, { status: 400 });
    }

    const mockToken = `mock-jwt-token-for-room-${roomId}-user-${profile.id}`;
    const mockUrl = "wss://mock-livekit-server.zigo.app";

    return NextResponse.json({ token: mockToken, serverUrl: mockUrl });
  } catch (error) {
    console.error("Room token error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
