"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { BackButton } from "@/components/back-button";
import { BottomNav } from "@/components/bottom-nav";
import { CookieConsentBanner } from "@/components/cookie-consent-banner";
import {
  DesktopSidebar,
  MobileMenuTriggerButton,
  MobileSidebarDrawer,
} from "@/components/desktop-sidebar";
import { DesktopTopBar } from "@/components/desktop-top-bar";
import { FirstLaunchWelcome } from "@/components/first-launch-welcome";
import { PipPomodoroWidget } from "@/components/focus/pip-pomodoro-widget";
import { LegalFooter } from "@/components/legal-footer";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { RealtimeNotificationsListener } from "@/components/realtime-notifications-listener";
import { RegistrationCampaignAnnouncement } from "@/components/registration-campaign-announcement";
import { RoleNextActionBar } from "@/components/role-next-action-bar";
import { ScrollToTopOnLogoTap } from "@/components/scroll-to-top-on-logo-tap";
import { SeoFooter } from "@/components/seo-footer";
import { ShortcutManagerModal } from "@/components/shortcuts/shortcut-manager-modal";
import { UserShortcutsProvider } from "@/components/shortcuts/user-shortcuts-provider";
import { useStreakTracker } from "@/hooks/use-streak-tracker";
import { clearAppBadgeCount, setAppBadgeCount } from "@/lib/client/app-badge";
import {
  getHeaderPrimaryAction,
  isParentSupervisionRole,
  isStudentGamificationRole,
  isTeacherStudioRole,
} from "@/lib/domain/role-navigation";
import { getRoleThemeClass, type ViewerRole } from "@/lib/domain/role-theme";
import type { CustomShortcut } from "@/lib/domain/user-shortcuts";
import { useMessages } from "@/lib/i18n/locale-context";

type AppShellProps = {
  canCreateSocialPost: boolean;
  children: ReactNode;
  initialShortcuts?: CustomShortcut[];
  isPreviewMode?: boolean;
  isPlatformAdmin?: boolean;
  roleAccentLabel: string;
  streakDays?: number;
  teacherInboxCount?: number;
  totalPoints?: number;
  unreadCount: number;
  userId?: string;
  viewerRole: ViewerRole;
};

export function AppShell({
  canCreateSocialPost,
  children,
  initialShortcuts = [],
  isPreviewMode = false,
  isPlatformAdmin = false,
  roleAccentLabel,
  streakDays = 0,
  teacherInboxCount = 0,
  totalPoints = 0,
  unreadCount: initialUnreadCount,
  userId,
  viewerRole,
}: AppShellProps) {
  const pathname = usePathname();
  const _router = useRouter();
  const m = useMessages();
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuOpenRef = useRef(false);

  useEffect(() => {
    mobileMenuOpenRef.current = mobileMenuOpen;
  }, [mobileMenuOpen]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleOpenMenu = () => setMobileMenuOpen(true);
    window.addEventListener("zigo:open-mobile-menu", handleOpenMenu);
    return () => {
      window.removeEventListener("zigo:open-mobile-menu", handleOpenMenu);
    };
  }, []);

  // Gamification: Track daily login streak automatically for signed-in users
  useStreakTracker(Boolean(userId));

  useEffect(() => {
    setUnreadCount(initialUnreadCount);
    void setAppBadgeCount(initialUnreadCount);
  }, [initialUnreadCount]);

  useEffect(() => {
    if (pathname === "/notifications") {
      setUnreadCount(0);
      void clearAppBadgeCount();
    }
  }, [pathname]);

  useEffect(() => {
    const handleUnreadUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ count?: number }>;
      const nextCount = typeof customEvent.detail?.count === "number" ? customEvent.detail.count : 0;
      setUnreadCount(nextCount);
      void setAppBadgeCount(nextCount);
    };

    const handleNewRealtimeNotification = () => {
      setUnreadCount((prev) => {
        const next = prev + 1;
        void setAppBadgeCount(next);
        return next;
      });
    };

    window.addEventListener("zigo:unread-count-updated", handleUnreadUpdate);
    window.addEventListener("zigo:notifications-read", handleUnreadUpdate);
    window.addEventListener("zigo:new-realtime-notification", handleNewRealtimeNotification);

    return () => {
      window.removeEventListener("zigo:unread-count-updated", handleUnreadUpdate);
      window.removeEventListener("zigo:notifications-read", handleUnreadUpdate);
      window.removeEventListener("zigo:new-realtime-notification", handleNewRealtimeNotification);
    };
  }, []);

  // Capacitor / Mobile hardware back button listener
  useEffect(() => {
    if (typeof window === "undefined") return;

    type MinimalAppPlugin = {
      addListener: (
        event: string,
        fn: (data: { canGoBack: boolean }) => void
      ) => Promise<{ remove: () => void }>;
      exitApp: () => Promise<void>;
    };

    let cleanup: (() => void) | undefined;
    const setupHardwareBack = async () => {
      try {
        const win = window as unknown as {
          Capacitor?: {
            Plugins?: {
              App?: MinimalAppPlugin;
            };
          };
        };

        let appPlugin = win.Capacitor?.Plugins?.App;

        if (!appPlugin) {
          try {
            const appModule = await import("@capacitor/app");
            appPlugin = appModule.App as unknown as MinimalAppPlugin;
          } catch {
            // Native back listener fallback
          }
        }

        if (!appPlugin) return;

        const handle = await appPlugin.addListener("backButton", () => {
          if (mobileMenuOpenRef.current) {
            setMobileMenuOpen(false);
            return;
          }

          const currentPath = window.location.pathname;
          
          // Ana ekranlarda geriye basılınca uygulamadan çıkılsın
          if (
            currentPath === "/" || 
            currentPath === "/auth" ||
            currentPath === "/student" ||
            currentPath === "/teacher" ||
            currentPath === "/parent" ||
            currentPath === "/explore"
          ) {
            void appPlugin.exitApp();
          } else {
            // Diğer sayfalarda Next.js router üzerinden bir öncekine dön
            _router.back();
          }
        });

        cleanup = () => {
          if (handle && typeof handle.remove === "function") {
            void handle.remove();
          }
        };
      } catch {
        // Native back listener fallback
      }
    };

    void setupHardwareBack();
    return () => {
      if (cleanup) cleanup();
    };
  }, [_router, pathname]);

  useEffect(() => {
    const isDarkPage = pathname.startsWith("/sparks") || pathname.startsWith("/micro");

    if (isDarkPage) {
      document.documentElement.classList.add("dark-theme");
    } else {
      document.documentElement.classList.remove("dark-theme");
    }
  }, [pathname]);

  const isStories = pathname.startsWith("/sparks");
  const isReels = pathname.startsWith("/micro");
  const isPost = pathname.startsWith("/post");
  const isImmersive = isStories || isReels || isPost;
  const hideQuickDock =
    isImmersive ||
    pathname === "/" ||
    pathname.startsWith("/auth") ||
    pathname.startsWith("/create") ||
    pathname.startsWith("/setup") ||
    pathname.startsWith("/learn") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/parent") ||
    pathname.startsWith("/student");

  return (
    <UserShortcutsProvider
      canCreateSocialPost={canCreateSocialPost}
      initialShortcuts={initialShortcuts}
      isPlatformAdmin={isPlatformAdmin}
      userId={userId}
      viewerRole={viewerRole}
    >
      <div
        className={`safe-screen safe-x zigo-shell-bg mx-auto flex w-full min-w-0 flex-col lg:flex-row lg:max-w-7xl lg:items-start lg:gap-8 lg:px-6 lg:py-6 lg:min-h-screen lg:overflow-visible ${
          pathname === "/"
            ? "max-w-full"
            : isImmersive
              ? "max-w-md relative bg-night lg:max-w-7xl"
              : "max-w-md lg:max-w-7xl overflow-x-clip md:my-6 md:min-h-[calc(100vh-3rem)] md:rounded-[2rem] md:border md:border-white/8 md:shadow-[0_32px_80px_rgba(0,0,0,0.45),0_0_0_1px_rgba(0,71,255,0.08)] lg:my-0 lg:rounded-none lg:border-none lg:shadow-none lg:overflow-visible"
        } ${getRoleThemeClass(viewerRole)}`}
      >
      {/* Desktop Persistent Left Navigation Sidebar & Mobile Slide-out Drawer */}
      {!isStories && !pathname.startsWith("/auth") ? (
        <>
          <DesktopSidebar
            canCreateSocialPost={canCreateSocialPost}
            isPlatformAdmin={isPlatformAdmin}
            roleAccentLabel={roleAccentLabel}
            teacherInboxCount={teacherInboxCount}
            unreadCount={unreadCount}
            viewerRole={viewerRole}
          />
          <MobileSidebarDrawer
            canCreateSocialPost={canCreateSocialPost}
            isOpen={mobileMenuOpen}
            isPlatformAdmin={isPlatformAdmin}
            onClose={() => setMobileMenuOpen(false)}
            roleAccentLabel={roleAccentLabel}
            teacherInboxCount={teacherInboxCount}
            unreadCount={unreadCount}
            viewerRole={viewerRole}
          />
        </>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col w-full">
        {userId ? <RealtimeNotificationsListener userId={userId} /> : null}
        {isPreviewMode ? <PreviewModeBanner /> : null}

        {/* Mobile Header (Hidden on Desktop where DesktopSidebar is active) */}
        {isImmersive ? null : (
          <div className="lg:hidden w-full">
            <Header
              canCreateSocialPost={canCreateSocialPost}
              isPlatformAdmin={isPlatformAdmin}
              onOpenMenu={() => setMobileMenuOpen(true)}
              roleAccentLabel={roleAccentLabel}
              unreadCount={unreadCount}
              viewerRole={viewerRole}
            />
          </div>
        )}

        {/* Desktop Global Top Bar (Hidden on Mobile) */}
        {!isImmersive && !pathname.startsWith("/auth") ? (
          <DesktopTopBar
            canCreateSocialPost={canCreateSocialPost}
            isPlatformAdmin={isPlatformAdmin}
            roleAccentLabel={roleAccentLabel}
            streakDays={streakDays}
            teacherInboxCount={teacherInboxCount}
            totalPoints={totalPoints}
            unreadCount={unreadCount}
            viewerRole={viewerRole}
          />
        ) : null}

        {!isImmersive ? (
          <a
            className="sr-only z-50 rounded-lg bg-night px-4 py-2 text-sm font-black text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
            data-testid="skip-to-content"
            href="#main-content"
          >
            {m.nav.skipToContent}
          </a>
        ) : null}

        <main
          key={pathname}
          className={`min-w-0 flex-1 w-full page-transition-fade ${
            isImmersive
              ? "overflow-hidden p-0"
              : pathname === "/"
                ? "p-0"
                : `px-4 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-[4.5rem] lg:pb-12 lg:px-0 py-3`
          }`}
          id="main-content"
        >
          {!isImmersive && !pathname.startsWith("/auth") && !isPlatformAdmin && pathname !== "/" ? (
            <div className="lg:hidden">
              <RoleNextActionBar canCreateSocialPost={canCreateSocialPost} viewerRole={viewerRole} />
            </div>
          ) : null}
          {children}
          {hideQuickDock || isPlatformAdmin || pathname === "/" ? null : (
            <div className="-mx-1 mt-6 lg:hidden">
              <QuickActionDock canCreateSocialPost={canCreateSocialPost} viewerRole={viewerRole} />
            </div>
          )}
        </main>

        {pathname.startsWith("/auth") ? (
          <LegalFooter />
        ) : !isImmersive && !isStories ? (
          <SeoFooter />
        ) : null}

        {isImmersive || pathname.startsWith("/auth") ? null : <CookieConsentBanner />}

        {/* Mobile Bottom Navigation (Hidden on Desktop) */}
        {isStories || isPost ? null : (
          <div className={`lg:hidden ${isReels ? "absolute inset-x-0 bottom-0 z-20" : ""}`}>
            <BottomNav
              canCreateSocialPost={canCreateSocialPost}
              isPlatformAdmin={isPlatformAdmin}
              teacherInboxCount={teacherInboxCount}
              unreadCount={unreadCount}
              variant={isReels ? "overlay" : "default"}
              viewerRole={viewerRole}
            />
          </div>
        )}

        {viewerRole !== "guest" ? <FirstLaunchWelcome /> : null}
        {viewerRole !== "guest" && !pathname.startsWith("/auth") ? (
          <RegistrationCampaignAnnouncement />
        ) : null}
        <PullToRefresh />
        <ScrollToTopOnLogoTap />
        {viewerRole === "student" ? <PipPomodoroWidget /> : null}
        {viewerRole !== "guest" || isPlatformAdmin ? <ShortcutManagerModal /> : null}
      </div>
    </div>
    </UserShortcutsProvider>
  );
}

function QuickActionDock({
  canCreateSocialPost,
  viewerRole,
}: {
  canCreateSocialPost: boolean;
  viewerRole: ViewerRole;
}) {
  const m = useMessages();
  const dock = m.dockByRole;

  if (isStudentGamificationRole(viewerRole)) {
    return (
      <section className="role-dock-student premium-action-dock relative mx-3 mb-2 overflow-hidden rounded-2xl border border-[#0047FF]/10 bg-[#09090B]/95 p-2 backdrop-blur">
        <div className="flex flex-wrap justify-center gap-1.5">
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-[#0047FF] text-white" href="/student">
            {dock.student.hub}
          </Link>
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-white/8 text-white/80 border border-white/10" href="/learn">
            {dock.student.learn}
          </Link>
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-white/8 text-white/80 border border-white/10" href="/board">
            Akıllı Tahta (Beta)
          </Link>
        </div>
      </section>
    );
  }

  if (isParentSupervisionRole(viewerRole)) {
    return (
      <section className="role-dock-parent premium-action-dock relative mx-3 mb-2 overflow-hidden rounded-2xl border border-[#0047FF]/10 bg-[#09090B]/95 p-2 backdrop-blur">
        <div className="flex flex-wrap justify-center gap-1.5">
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-[#0047FF] text-white" href="/parent">
            {dock.parent.hub}
          </Link>
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-white/8 text-white/80 border border-white/10" href="/family">
            {dock.parent.family}
          </Link>
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-white/8 text-white/80 border border-white/10" href="/store">
            {dock.parent.rewards}
          </Link>
        </div>
      </section>
    );
  }

  if (isTeacherStudioRole(viewerRole)) {
    return (
      <section className="role-dock-teacher premium-action-dock relative mx-3 mb-2 overflow-hidden rounded-2xl border border-slate-200 bg-white/95 p-2 backdrop-blur">
        <div className="flex flex-wrap justify-center gap-1.5">
          {canCreateSocialPost ? (
            <>
              <Link className="zigo-compact-pill tap-scale rounded-xl bg-night text-white" href="/create">
                {m.header.create}
              </Link>
              <Link className="zigo-compact-pill tap-scale rounded-xl bg-slate-100 text-night" href="/create?mode=micro">
                {dock.teacher.micro}
              </Link>
            </>
          ) : null}
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-slate-100 text-night" href="/teacher">
            {dock.teacher.studio}
          </Link>
          <Link className="zigo-compact-pill tap-scale rounded-xl bg-slate-100 text-night" href="/board">
            Akıllı Tahta (Beta)
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="premium-action-dock relative mx-3 mb-2 overflow-hidden rounded-2xl border border-violet-100 bg-white/95 p-2 backdrop-blur">
      <div className="flex flex-wrap justify-center gap-1.5">
        <Link className="zigo-compact-pill tap-scale rounded-xl bg-gradient-to-r from-crystal to-fuchsia-500 text-white" href="/auth">
          {m.common.signIn}
        </Link>
        <Link className="zigo-compact-pill tap-scale rounded-xl bg-slate-100 text-night" href="/explore">
          {m.nav.search}
        </Link>
      </div>
    </section>
  );
}

function Header({
  canCreateSocialPost,
  isPlatformAdmin = false,
  onOpenMenu,
  roleAccentLabel,
  unreadCount,
  viewerRole,
}: {
  canCreateSocialPost: boolean;
  isPlatformAdmin?: boolean;
  onOpenMenu?: () => void;
  roleAccentLabel: string;
  unreadCount: number;
  viewerRole: ViewerRole;
}) {
  const m = useMessages();
  const h = m.header;
  const pathname = usePathname();
  const _router = useRouter();
  const primaryAction = getHeaderPrimaryAction(viewerRole, canCreateSocialPost, { isPlatformAdmin });
  const showLessonRequestsShortcut =
    isPlatformAdmin || isTeacherStudioRole(viewerRole) || isParentSupervisionRole(viewerRole);
  const isHomePage = pathname === "/";
  const isDarkPage = pathname.startsWith("/sparks") || pathname.startsWith("/micro");

  return (
    <header className={`safe-top zigo-topbar sticky top-0 z-10 min-w-0 px-4 py-2 backdrop-blur-xl border-b shadow-sm transition-all duration-300 ${
      isDarkPage
        ? "bg-slate-950/90 border-slate-800/80 text-white"
        : "bg-white/95 border-slate-200/80 text-night"
    } ${isHomePage ? "hidden md:block" : "block"}`}>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {!pathname.startsWith("/auth") ? (
            <MobileMenuTriggerButton isDarkPage={isDarkPage} onClick={onOpenMenu} />
          ) : null}
          {!isHomePage ? <BackButton fallbackHref="/" /> : null}
          <LogoLink isDarkPage={isDarkPage} roleAccentLabel={roleAccentLabel} viewerRole={viewerRole} />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {showLessonRequestsShortcut ? (
            <Link
              aria-label="Ders Talepleri"
              className={`tap-scale flex size-9 items-center justify-center transition hover:text-crystal ${
                isDarkPage ? "text-slate-100" : "text-night"
              }`}
              href="/teacher/lessons"
              title="Ders Talepleri"
            >
              <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </Link>
          ) : null}

          {viewerRole === "guest" && !isPlatformAdmin ? (
            <Link
              href="/auth"
              className="tap-scale rounded-xl bg-[#0047FF] px-3.5 py-1.5 text-xs font-black text-white shadow-xs hover:bg-[#003be0] transition"
            >
              Giriş Yap
            </Link>
          ) : (
            <Link
              aria-label={primaryAction.isAdmin ? "Yönetici Paneli" : primaryAction.isCreate ? h.create : h.askQuestion}
              className={`tap-scale flex size-9 items-center justify-center transition hover:text-crystal ${
                isDarkPage ? "text-slate-100" : "text-night"
              }`}
              href={primaryAction.href}
            >
              {primaryAction.isAdmin ? (
                <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              ) : primaryAction.isCreate ? (
                <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <rect height="18" rx="5" width="18" x="3" y="3" />
                  <path d="M12 8v8" />
                  <path d="M8 12h8" />
                </svg>
              ) : (
                <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M21 12a8.5 8.5 0 0 1-9 8.5 9.6 9.6 0 0 1-4.2-.95L3 20.5l1.3-4A8.5 8.5 0 1 1 21 12z" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
              )}
            </Link>
          )}
          {viewerRole !== "guest" || isPlatformAdmin ? (
            <Link aria-label={h.notifications} className={`tap-scale relative flex size-9 items-center justify-center transition hover:text-berry ${isDarkPage ? "text-slate-100" : "text-night"}`} href="/notifications">
              <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5" />
                <path d="M9.5 17a2.5 2.5 0 0 0 5 0" />
              </svg>
              {unreadCount > 0 ? (
                <span className="zigo-badge-count absolute -right-2 -top-2 flex size-5 items-center justify-center rounded-full bg-rose-500 text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </Link>
          ) : null}

        </div>
      </div>
    </header>
  );
}

function LogoLink({
  isDarkPage = false,
  roleAccentLabel,
  viewerRole,
}: {
  isDarkPage?: boolean;
  roleAccentLabel: string;
  viewerRole: ViewerRole;
}) {
  const pathname = usePathname();
  const m = useMessages();

  function handleLogoClick(e: React.MouseEvent) {
    if (pathname === "/") {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent("zigo:logo-tap"));
    }
  }

  const showRoleAccent = viewerRole !== "guest" && roleAccentLabel && roleAccentLabel !== m.roles.guest;

  return (
    <Link href="/" className="tap-scale flex min-w-0 items-center gap-1.5 overflow-hidden" onClick={handleLogoClick}>
      <span className={`zigo-wordmark shrink-0 ${isDarkPage ? "!text-white" : ""}`}>Zigo</span>
      {showRoleAccent ? (
        <span className="role-accent-chip inline-flex max-w-[6.5rem] truncate rounded-full px-2 py-0.5 sm:max-w-[8rem]">
          {roleAccentLabel}
        </span>
      ) : null}
    </Link>
  );
}

function PreviewModeBanner() {
  const m = useMessages();
  return (
    <div className="bg-amber-500 text-white text-xs font-black px-4 py-2 text-center flex justify-between items-center">
      <span>{m.preview.message}</span>
      <Link className="underline font-bold" href="/setup">
        {m.preview.setup}
      </Link>
    </div>
  );
}

// dailyActions Spark Micro z.spark z.micro


