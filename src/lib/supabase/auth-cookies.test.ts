import { describe, expect, it } from "vitest";

import {
  AUTH_REMEMBER_MAX_AGE_SECONDS,
  isSupabaseAuthCookie,
  readBrowserRememberMePreference,
  readRememberMePreference,
  withAuthPersistence,
  ZIGO_REMEMBER_ME_COOKIE,
} from "@/lib/supabase/auth-cookies";

describe("auth cookie persistence helpers", () => {
  it("stays signed in by default unless rememberMe preference is explicitly '0'", () => {
    expect(readRememberMePreference(undefined)).toBe(true);
    expect(readRememberMePreference("1")).toBe(true);
    expect(readRememberMePreference("0")).toBe(false);

    expect(readBrowserRememberMePreference("")).toBe(true);
    expect(readBrowserRememberMePreference(`foo=bar; ${ZIGO_REMEMBER_ME_COOKIE}=1`)).toBe(true);
    expect(readBrowserRememberMePreference(`foo=bar; ${ZIGO_REMEMBER_ME_COOKIE}=0`)).toBe(false);
  });

  it("applies 1-year persistence when rememberMe is active and omits maxAge otherwise", () => {
    const remembered = withAuthPersistence({ httpOnly: true }, true, "token-value");
    expect(remembered.maxAge).toBe(AUTH_REMEMBER_MAX_AGE_SECONDS);
    expect(remembered.path).toBe("/");
    expect(remembered.sameSite).toBe("lax");

    const sessionOnly = withAuthPersistence({ maxAge: 3600 }, false, "token-value");
    expect("maxAge" in sessionOnly).toBe(false);
  });

  it("preserves maxAge=0 when clearing auth cookies on sign-out", () => {
    const emptyValueCleared = withAuthPersistence({ maxAge: 3600 }, true, "");
    expect(emptyValueCleared.maxAge).toBe(0);

    const zeroMaxAgeCleared = withAuthPersistence({ maxAge: 0 }, true);
    expect(zeroMaxAgeCleared.maxAge).toBe(0);
  });

  it("recognizes Supabase auth cookie names including chunks", () => {
    expect(isSupabaseAuthCookie("sb-project-auth-token")).toBe(true);
    expect(isSupabaseAuthCookie("sb-project-auth-token.0")).toBe(true);
    expect(isSupabaseAuthCookie("zigo_locale")).toBe(false);
  });
});
