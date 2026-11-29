import { createClient } from "@/lib/supabase/client";

export type SignOutResult =
  | { ok: true }
  | { ok: false; reason: "failed" | "connection" };

/**
 * Clears the active server and browser session and reloads to `/auth`.
 * Triggers subtle haptic feedback on mobile devices when available.
 */
export async function performSignOut(): Promise<SignOutResult> {
  if (typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate(10);
    } catch {
      // Haptics are optional on unsupported devices.
    }
  }

  try {
    const response = await fetch("/api/auth/sign-out", {
      method: "POST",
      credentials: "include",
    });
    if (!response.ok) {
      return { ok: false, reason: "failed" };
    }

    try {
      await createClient().auth.signOut({ scope: "local" });
    } catch {
      // Public Supabase env vars may be absent in preview/test modes.
    }

    // Hard reload clears cached RSC trees and re-evaluates middleware auth gates.
    window.location.href = "/auth";
    return { ok: true };
  } catch {
    return { ok: false, reason: "connection" };
  }
}
