import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "edge";

import { isSupabaseAuthCookie } from "@/lib/supabase/auth-cookies";
import { createAuthActionClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createAuthActionClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // Explicitly expire every chunked Supabase auth cookie on the response.
    const cookieStore = await cookies();
    for (const cookie of cookieStore.getAll()) {
      if (isSupabaseAuthCookie(cookie.name)) {
        cookieStore.set(cookie.name, "", {
          path: "/",
          maxAge: 0,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
        });
      }
    }

    return NextResponse.json({ data: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sign out failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
