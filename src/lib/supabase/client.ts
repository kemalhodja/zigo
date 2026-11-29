import { createBrowserClient } from "@supabase/ssr";

import {
  AUTH_REMEMBER_MAX_AGE_SECONDS,
  readBrowserRememberMePreference,
} from "./auth-cookies";
import type { Database } from "./database.types";

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  const rememberMe = readBrowserRememberMePreference();

  return createBrowserClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      ...(rememberMe ? { maxAge: AUTH_REMEMBER_MAX_AGE_SECONDS } : {}),
    },
  });
}
