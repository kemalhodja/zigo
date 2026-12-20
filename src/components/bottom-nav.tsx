"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { getAdminNavItems, getBottomNavItems, getRoleNavLabels } from "@/lib/domain/role-navigation";
import type { ViewerRole } from "@/lib/domain/role-theme";
import { useMessages } from "@/lib/i18n/locale-context";
import { ZIGO_PATHS } from "@/lib/zigo-vocabulary";

export function BottomNav({
  canCreateSocialPost = false,
  unreadCount = 0,
  teacherInboxCount = 0,
  variant = "default",
  viewerRole = "guest",
  isPlatformAdmin = false,
}: {
  canCreateSocialPost?: boolean;
  unreadCount?: number;
  teacherInboxCount?: number;
  variant?: "default" | "overlay";
  viewerRole?: ViewerRole;
  isPlatformAdmin?: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const messages = useMessages();
  const microPath = ZIGO_PATHS.micro;

  const navItems = isPlatformAdmin
    ? getAdminNavItems({ admin: "Yönetici", profile: messages.nav.profile })
    : getBottomNavItems(
        viewerRole,
        { ...getRoleNavLabels(viewerRole, messages), signIn: messages.common.signIn },
        {
          canCreateSocialPost,
        },
      );

  const roleNavClass = isPlatformAdmin
    ? "role-bottom-nav-admin"
    : viewerRole === "student"
      ? "role-bottom-nav-student"
      : viewerRole === "parent"
        ? "role-bottom-nav-parent"
        : viewerRole === "teacher"
          ? "role-bottom-nav-teacher"
          : "";

  return (
    <nav
      className={`safe-bottom safe-x lg:hidden fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md md:max-w-lg grid grid-cols-5 px-1 py-0.5 text-center zigo-nav-label ${roleNavClass} ${
        variant === "overlay"
          ? "border-t border-white/10 bg-black/35 text-white backdrop-blur-md"
          : "zigo-bottom-bar text-slate-300"
      }`}
      style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
    >
      {navItems.map((item) => {
        const isActive = item.match(pathname);
        const isMicroLink = item.href === microPath;

        return (
          <Link
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
            data-micro-link={isMicroLink ? "true" : undefined}
            prefetch={true}
            onMouseEnter={() => router.prefetch(item.href)}
            onTouchStart={() => router.prefetch(item.href)}
            onClick={() => {
              if (typeof navigator !== "undefined" && navigator.vibrate) {
                try { navigator.vibrate(8); } catch { /* ignore */ }
              }
            }}
            className={`tap-scale relative flex touch-manipulation flex-col items-center justify-center gap-0 rounded-lg py-1 transition ${
              isActive
                ? variant === "overlay"
                  ? "bg-white/25 text-white shadow-sm"
                  : "text-[#0047FF]"
                : variant === "overlay"
                  ? "text-white/80 hover:text-white"
                  : "text-slate-400 hover:text-slate-700"
            }`}
            href={item.href}
            key={item.href}
          >
            <span className={`role-nav-icon flex size-7 items-center justify-center transition-all duration-300 ${isActive ? "scale-110 drop-shadow-[0_0_8px_rgba(0,71,255,0.55)]" : ""}`}>
              <NavIcon active={isActive} name={item.icon} variant={variant} />
            </span>
            <span className={`max-w-full truncate px-0.5 text-center text-[0.63rem] leading-tight ${isActive ? (variant === "overlay" ? "font-bold text-white" : "font-bold") : "font-semibold"}`}>
              {item.label}
            </span>
            {item.href === "/notifications" && unreadCount > 0 ? (
              <span className="zigo-badge-count absolute right-1 top-0.5 flex min-w-3.5 items-center justify-center rounded-full bg-rose-500 px-0.5 text-[0.6rem] text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            ) : item.href === "/profile" && teacherInboxCount > 0 ? (
              <span className="zigo-badge-count absolute right-1 top-0.5 flex min-w-3.5 items-center justify-center rounded-full bg-amber-500 px-0.5 text-[0.6rem] text-white">
                {teacherInboxCount > 9 ? "9+" : teacherInboxCount}
              </span>
            ) : null}
            {isActive ? (
              <span
                className={`absolute bottom-0 h-[2px] w-6 rounded-full transition-all duration-300 ${
                  variant === "overlay" ? "bg-white" : "bg-[#0047FF]"
                }`}
                style={{ boxShadow: variant === "overlay" ? "none" : "0 0 8px rgba(0,71,255,0.5)" }}
              />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

function NavIcon({
  active,
  name,
  variant = "default",
}: {
  active: boolean;
  name: string;
  variant?: "default" | "overlay";
}) {
  const activeFill = variant === "overlay" ? "currentColor" : "#2563EB";
  if (name === "home") {
    return (
      <svg aria-hidden="true" className="size-5" fill={active ? activeFill : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M3 11l9-8 9 8" />
        <path d="M5 10v10h14V10" />
      </svg>
    );
  }

  if (name === "search") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
    );
  }

  if (name === "create") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <rect height="18" rx="5" width="18" x="3" y="3" />
        <path d="M12 8v8" />
        <path d="M8 12h8" />
      </svg>
    );
  }

  if (name === "ask") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <path d="M21 12a8.5 8.5 0 0 1-9 8.5 9.6 9.6 0 0 1-4.2-.95L3 20.5l1.3-4A8.5 8.5 0 1 1 21 12z" />
        <path d="M9.5 9.5a2.5 2.5 0 0 1 4.2 1.8c0 1.9-1.7 2.3-1.7 3.7" />
        <path d="M12 18h.01" />
      </svg>
    );
  }

  if (name === "learn") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    );
  }

  if (name === "parent") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  if (name === "studio") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <rect height="7" rx="1" width="7" x="3" y="3" />
        <rect height="7" rx="1" width="7" x="14" y="3" />
        <rect height="7" rx="1" width="7" x="14" y="14" />
        <rect height="7" rx="1" width="7" x="3" y="14" />
      </svg>
    );
  }

  if (name === "micro") {
    return (
      <svg aria-hidden="true" className="size-5" fill={active ? activeFill : "none"} stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <rect height="16" rx="4" width="18" x="3" y="4" />
        <path d="M8 4l3 5" />
        <path d="M14 4l3 5" />
        <path d="M11 12l4 2.5-4 2.5z" />
      </svg>
    );
  }

  if (name === "admin") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
      </svg>
    );
  }

  if (name === "moderation") {
    return (
      <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={active ? "2.6" : "2"} viewBox="0 0 24 24">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }

  return (
    <span className={`flex size-5 items-center justify-center rounded-full border-2 border-current p-0.5 ${active ? "bg-current" : ""}`}>
      <span className={`size-full rounded-full ${active ? "bg-white" : "bg-current"}`} />
    </span>
  );
}

