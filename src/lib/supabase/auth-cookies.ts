export const ZIGO_REMEMBER_ME_COOKIE = "zigo_remember_me";

/** Stay signed in until explicit sign-out (mobile-friendly). */
export const AUTH_REMEMBER_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/** Shorter session when the user opts out of remember-me. */
export const AUTH_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24;

export function getAuthCookieMaxAge(rememberMe: boolean): number | undefined {
  return rememberMe ? AUTH_REMEMBER_MAX_AGE_SECONDS : undefined;
}

export function readRememberMePreference(cookieValue: string | undefined) {
  return cookieValue !== "0";
}

export function readBrowserRememberMePreference(cookieHeader?: string) {
  const source =
    cookieHeader ?? (typeof document !== "undefined" ? document.cookie : undefined);
  if (!source) return true;

  const match = source
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${ZIGO_REMEMBER_ME_COOKIE}=`));
  if (!match) return true;

  return readRememberMePreference(match.slice(ZIGO_REMEMBER_ME_COOKIE.length + 1));
}

export function withAuthPersistence<T extends Record<string, unknown>>(
  options: T,
  rememberMe: boolean,
  value?: string,
): T {
  const isDeletion =
    value === "" ||
    options.maxAge === 0 ||
    (options.expires instanceof Date && options.expires.getTime() <= 0);

  const maxAge = isDeletion ? 0 : getAuthCookieMaxAge(rememberMe);
  const nextOptions: Record<string, unknown> = { ...options };

  if (maxAge !== undefined) {
    nextOptions.maxAge = maxAge;
  } else {
    delete nextOptions.maxAge;
  }

  return {
    ...nextOptions,
    path: (options.path as string | undefined) ?? "/",
    sameSite: (options.sameSite as "lax" | "strict" | "none" | undefined) ?? "lax",
    secure: (options.secure as boolean | undefined) ?? process.env.NODE_ENV === "production",
  } as unknown as T;
}

export function isSupabaseAuthCookie(name: string) {
  return name.startsWith("sb-") || name.includes("auth-token");
}
