import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";

import {
  authGateRedirectPath,
  isEmailConfirmed,
  isPublicAuthCheckpointPath,
  isSessionRequiredAuthCheckpointPath,
  requiresEmailConfirmation,
  resolveAuthGate,
} from "@/lib/domain/auth-gates";
import {
  isSupabaseAuthCookie,
  readRememberMePreference,
  withAuthPersistence,
  ZIGO_REMEMBER_ME_COOKIE,
} from "@/lib/supabase/auth-cookies";
import type { Database, UserRole } from "@/lib/supabase/database.types";

const protectedPagePrefixes = [
  "/",
  "/admin",
  "/avatar",
  "/collections",
  "/create",
  "/explore",
  "/family",
  "/feed",
  "/games",
  "/learn",
  "/lesson-requests",
  "/moderation",
  "/notifications",
  "/parent",
  "/post",
  "/profile",
  "/profiles",
  "/questions",
  "/micro",
  "/rooms",
  "/store",
  "/sparks",
  "/student",
  "/teacher",
];

const publicPagePrefixes = [
  "/auth",
  "/board",
  "/kampanya",
  "/legal",
  "/onboarding",
  "/readiness",
  "/setup",
];

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/posts") {
    return NextResponse.json(
      {
        error: "Legacy posts API retired. Use GET/POST /api/social/posts instead.",
        code: "LEGACY_POSTS_RETIRED",
        replacement: "/api/social/posts",
      },
      { status: 410 },
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const rememberMe = readRememberMePreference(request.cookies.get(ZIGO_REMEMBER_ME_COOKIE)?.value);

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(
            name,
            value,
            isSupabaseAuthCookie(name) ? withAuthPersistence(options, rememberMe, value) : options,
          );
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Catch Supabase recovery/auth links that land on "/" or "/auth" when redirect_to falls back to site_url
  if (pathname === "/" || pathname === "/auth") {
    const typeParam = request.nextUrl.searchParams.get("type");
    const tokenHashParam = request.nextUrl.searchParams.get("token_hash");
    const codeParam = request.nextUrl.searchParams.get("code");
    const errorCodeParam = request.nextUrl.searchParams.get("error_code");

    if (typeParam === "recovery" || (tokenHashParam && (!typeParam || typeParam === "recovery"))) {
      const targetUrl = new URL("/auth/reset-password", request.url);
      request.nextUrl.searchParams.forEach((v, k) => targetUrl.searchParams.set(k, v));
      return NextResponse.redirect(targetUrl);
    }

    if (codeParam) {
      const targetUrl = new URL("/auth/callback", request.url);
      request.nextUrl.searchParams.forEach((v, k) => targetUrl.searchParams.set(k, v));
      if (!targetUrl.searchParams.has("next")) {
        targetUrl.searchParams.set("next", "/auth/reset-password");
      }
      return NextResponse.redirect(targetUrl);
    }

    if (errorCodeParam === "otp_expired") {
      const targetUrl = new URL("/auth/reset-password", request.url);
      request.nextUrl.searchParams.forEach((v, k) => targetUrl.searchParams.set(k, v));
      return NextResponse.redirect(targetUrl);
    }
  }

  if (shouldSkipRoute(pathname)) {
    return response;
  }

  if (isPublicAuthCheckpointPath(pathname)) {
    if (user && isEmailConfirmed(user)) {
      const gate = await resolveAuthGate(supabase, user);
      const adminOptions = await getPlatformAdminRedirectOptions(supabase);
      return NextResponse.redirect(new URL(authGateRedirectPath(gate, adminOptions), request.url));
    }

    return response;
  }

  if (isSessionRequiredAuthCheckpointPath(pathname)) {
    if (!user) {
      const authUrl = new URL("/auth", request.url);
      authUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(authUrl);
    }

    const gate = await resolveAuthGate(supabase, user);
    if (gate !== "student-document") {
      const adminOptions = await getPlatformAdminRedirectOptions(supabase);
      return NextResponse.redirect(new URL(authGateRedirectPath(gate, adminOptions), request.url));
    }

    return response;
  }

  if (pathname === "/auth" && user) {
    const gate = await resolveAuthGate(supabase, user);
    const adminOptions = await getPlatformAdminRedirectOptions(supabase);
    if (gate !== "ready") {
      return NextResponse.redirect(new URL(authGateRedirectPath(gate, adminOptions), request.url));
    }

    const next = request.nextUrl.searchParams.get("next");
    const safeNext =
      next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : null;
    const destination = safeNext ?? authGateRedirectPath("ready", adminOptions);
    return NextResponse.redirect(new URL(destination, request.url));
  }

  if ((pathname === "/onboarding" || pathname.startsWith("/onboarding/")) && user && requiresEmailConfirmation(user)) {
    return NextResponse.redirect(new URL("/auth/verify-email", request.url));
  }

  if (!isProtectedPage(pathname)) {
    return response;
  }

  // Anonymous visitors get the public preview feed on "/" instead of a hard
  // bounce to /auth (roadmap #6). Every other protected page still redirects.
  if (pathname === "/") {
    return response;
  }

  if (!user) {
    const authUrl = new URL("/auth", request.url);
    authUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(authUrl);
  }

  const gate = await resolveAuthGate(supabase, user);

  if (gate !== "ready") {
    const adminOptions = await getPlatformAdminRedirectOptions(supabase);
    return NextResponse.redirect(new URL(authGateRedirectPath(gate, adminOptions), request.url));
  }

  // Role-based Route Guard
  if (pathname.startsWith('/teacher') || pathname.startsWith('/parent') || pathname.startsWith('/student')) {
    const { data: userRow } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const role = userRow?.role as UserRole | undefined;

    const isCreatorRole =
      role === "teacher" ||
      role === "platform" ||
      role === "education_institution" ||
      role === "education_platform" ||
      role === "publisher";

    const isTeacherToolSubroute =
      pathname.startsWith("/teacher/") && !pathname.startsWith("/teacher/lessons");

    // Keep /teacher role-preview and /teacher/lessons parent marketplace accessible,
    // while locking operational teacher studio sub-routes to creators and admins.
    if (isTeacherToolSubroute && !isCreatorRole) {
      const adminOptions = await getPlatformAdminRedirectOptions(supabase);
      if (!adminOptions.isPlatformAdmin) {
        return NextResponse.redirect(new URL("/", request.url));
      }
    }

    if (pathname.startsWith("/teacher") && !isCreatorRole && role !== "student" && role !== "parent") {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (pathname.startsWith('/parent') && role !== 'parent') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    if (pathname.startsWith('/student') && role !== 'student') {
      // Allow other roles to access the games section
      if (!pathname.startsWith('/games')) {
        return NextResponse.redirect(new URL('/', request.url));
      }
    }
  }

  return response;
}

async function getPlatformAdminRedirectOptions(
  supabase: ReturnType<typeof createServerClient<Database>>,
) {
  const { data: isPlatformAdmin } = await supabase.rpc("current_user_is_platform_admin");
  return { isPlatformAdmin: Boolean(isPlatformAdmin) };
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.json).*)"],
};

function shouldSkipRoute(pathname: string) {
  return (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/manifest.json" ||
    pathname === "/privacy-policy.html" ||
    pathname === "/terms-of-use.html" ||
    pathname === "/offline.html" ||
    pathname === "/sw.js" ||
    pathname.startsWith("/auth/callback")
  );
}

const PUBLIC_ENTITY_DETAIL_REGEX =
  /^\/(profile|post|questions)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isProtectedPage(pathname: string) {
  if (publicPagePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return false;
  }

  // Allow public SEO detail pages (/profile/[uuid], /post/[uuid], /questions/[uuid])
  // whose own page components enforce privacy, is_private, followers_only, and noindex guards.
  if (PUBLIC_ENTITY_DETAIL_REGEX.test(pathname)) {
    return false;
  }

  return protectedPagePrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
