"use client";

import {
  Bell,
  Compass,
  Crown,
  Download,
  FileText,
  Film,
  Gamepad2,
  GraduationCap,
  Home,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PenTool,
  Plus,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { APP_VERSION, GOOGLE_PLAY_STORE_URL } from "@/lib/app-links";
import { performSignOut } from "@/lib/client/sign-out";
import type { ViewerRole } from "@/lib/domain/role-theme";
import { useMessages } from "@/lib/i18n/locale-context";
import { ZIGO_PATHS } from "@/lib/zigo-vocabulary";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type DesktopSidebarProps = {
  canCreateSocialPost?: boolean;
  isPlatformAdmin?: boolean;
  roleAccentLabel: string;
  teacherInboxCount?: number;
  unreadCount: number;
  viewerRole: ViewerRole;
};

export function MobileMenuTriggerButton({
  isDarkPage = false,
  onClick,
  className = "",
}: {
  isDarkPage?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      aria-label="Menüyü aç"
      className={`tap-scale flex size-9 shrink-0 items-center justify-center rounded-xl transition hover:bg-slate-100/80 ${
        isDarkPage ? "text-slate-100 hover:bg-white/10" : "text-night"
      } ${className}`}
      data-testid="mobile-menu-trigger"
      onClick={() => {
        if (onClick) {
          onClick();
        } else if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("zigo:open-mobile-menu"));
        }
      }}
      title="Menü"
      type="button"
    >
      <Menu className="size-5.5" />
    </button>
  );
}

export function DesktopSidebar(props: DesktopSidebarProps) {
  return (
    <aside
      aria-label="Masaüstü Gezinme Menüsü"
      className="hidden lg:flex flex-col w-64 shrink-0 self-start sticky top-4 h-[calc(100vh-2rem)] select-none"
    >
      <div className="flex flex-col h-full rounded-3xl border border-slate-200/80 bg-white/95 p-4 shadow-sm backdrop-blur-xl justify-between overflow-y-auto no-scrollbar">
        <SidebarContent {...props} />
      </div>
    </aside>
  );
}

export function MobileSidebarDrawer({
  isOpen,
  onClose,
  ...props
}: DesktopSidebarProps & {
  isOpen: boolean;
  onClose: () => void;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = drawerRef.current;
    if (!container) return;

    container.inert = !isOpen;
    if (!isOpen && container.contains(document.activeElement)) {
      (document.activeElement as HTMLElement | null)?.blur();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <div
      ref={drawerRef}
      aria-hidden={!isOpen}
      className={`lg:hidden fixed inset-0 z-[70] transition-[opacity,visibility] duration-300 ${
        isOpen ? "visible pointer-events-auto opacity-100" : "invisible pointer-events-none opacity-0"
      }`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <aside
        aria-label="Mobil Gezinme Menüsü"
        aria-modal="true"
        className={`safe-top safe-bottom relative flex h-full w-[82vw] max-w-[300px] flex-col bg-white p-4 shadow-2xl transition-transform duration-300 ease-out overflow-y-auto no-scrollbar select-none ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        role="dialog"
      >
        <SidebarContent {...props} isMobileDrawer onClose={onClose} onNavigate={onClose} />
      </aside>
    </div>
  );
}

function SidebarContent({
  canCreateSocialPost = false,
  isPlatformAdmin = false,
  roleAccentLabel,
  teacherInboxCount = 0,
  unreadCount = 0,
  viewerRole,
  isMobileDrawer = false,
  onClose,
  onNavigate,
}: DesktopSidebarProps & {
  isMobileDrawer?: boolean;
  onClose?: () => void;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const m = useMessages();
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.matchMedia("(display-mode: standalone)").matches) {
        setIsInstalled(true);
      }

      const handleBeforeInstallPrompt = (e: Event) => {
        e.preventDefault();
        setInstallPrompt(e as BeforeInstallPromptEvent);
      };

      const handleAppInstalled = () => {
        setIsInstalled(true);
        setInstallPrompt(null);
      };

      window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.addEventListener("appinstalled", handleAppInstalled);

      return () => {
        window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.removeEventListener("appinstalled", handleAppInstalled);
      };
    }
  }, []);

  const handleInstallClick = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setIsInstalled(true);
      }
      setInstallPrompt(null);
    } else {
      if (typeof window !== "undefined") {
        window.alert(
          "Zigo'yu masaüstü uygulaması olarak yüklemek için tarayıcınızın adres çubuğundaki (veya ayarlar menüsündeki) 'Uygulamayı Yükle' simgesini tıklayabilirsiniz."
        );
      }
    }
  };

  const isGuest = viewerRole === "guest" && !isPlatformAdmin;

  // Primary navigation items (keep guest view focused on Home & Explore)
  const mainNavItems = isGuest
    ? [
        {
          name: "Ana Sayfa",
          href: "/",
          icon: Home,
          isActive: pathname === "/",
        },
        {
          name: "Keşfet",
          href: "/explore",
          icon: Compass,
          isActive: pathname.startsWith("/explore"),
        },
      ]
    : [
        {
          name: "Ana Sayfa",
          href: "/",
          icon: Home,
          isActive: pathname === "/",
        },
        {
          name: "Keşfet",
          href: "/explore",
          icon: Compass,
          isActive: pathname.startsWith("/explore"),
        },
        {
          name: "Reels & Kısa Ders",
          href: ZIGO_PATHS.micro,
          icon: Film,
          isActive: pathname.startsWith(ZIGO_PATHS.micro),
        },
      ];

  // Role-specific workspace links
  const roleNavItems = [];

  if (viewerRole === "student") {
    roleNavItems.push(
      {
        name: "Öğrenci Paneli",
        href: "/student",
        icon: GraduationCap,
        isActive: pathname.startsWith("/student"),
      },
      {
        name: "Ders & Çalışma",
        href: "/learn",
        icon: Sparkles,
        isActive: pathname.startsWith("/learn"),
      },
      {
        name: "Odak & Pomodoro",
        href: "/focus",
        icon: Sparkles,
        isActive: pathname.startsWith("/focus") || pathname.startsWith("/rooms"),
      },
      {
        name: "Zeka Oyunları",
        href: "/games",
        icon: Gamepad2,
        isActive: pathname.startsWith("/games"),
      },
      {
        name: "Zigo Mağaza",
        href: "/store",
        icon: ShoppingBag,
        isActive: pathname.startsWith("/store"),
      },
      {
        name: "Quiz & Yazılı",
        href: "/quizzes",
        icon: FileText,
        isActive: pathname.startsWith("/quizzes"),
      },
      {
        name: "Akıllı Tahta (Beta)",
        href: "/board",
        icon: PenTool,
        isActive: pathname.startsWith("/board"),
      },
    );
  } else if (
    viewerRole === "teacher" ||
    viewerRole === "education_institution" ||
    viewerRole === "education_platform" ||
    viewerRole === "publisher"
  ) {
    const studioTitle =
      viewerRole === "education_institution"
        ? "Kurum Paneli"
        : viewerRole === "education_platform"
          ? "Platform Paneli"
          : viewerRole === "publisher"
            ? "Yayınevi Paneli"
            : "Öğretmen Stüdyosu";

    roleNavItems.push(
      {
        name: studioTitle,
        href: "/teacher",
        icon: Sparkles,
        isActive:
          pathname.startsWith("/teacher") &&
          !pathname.startsWith("/teacher/lessons") &&
          !pathname.startsWith("/teacher/written-exam"),
      },
      {
        name: "Yazılı Stüdyosu",
        href: "/teacher/written-exam",
        icon: FileText,
        isActive: pathname.startsWith("/teacher/written-exam"),
      },
      {
        name: "Ders Talepleri",
        href: "/teacher/lessons",
        icon: MessageSquare,
        badge: teacherInboxCount > 0 ? teacherInboxCount : undefined,
        isActive: pathname.startsWith("/teacher/lessons"),
      },
      {
        name: "Quiz & Yazılı",
        href: "/quizzes",
        icon: FileText,
        isActive: pathname.startsWith("/quizzes"),
      },
      {
        name: "Akıllı Tahta (Beta)",
        href: "/board",
        icon: PenTool,
        isActive: pathname.startsWith("/board"),
      },
      {
        name: "Zigo Oyun Salonu",
        href: "/games",
        icon: Gamepad2,
        isActive: pathname.startsWith("/games"),
      },
    );
  } else if (viewerRole === "parent") {
    roleNavItems.push(
      {
        name: "Veli Paneli",
        href: "/parent",
        icon: Users,
        isActive: pathname.startsWith("/parent"),
      },
      {
        name: "Aile & Çocuklar",
        href: "/family",
        icon: GraduationCap,
        isActive: pathname.startsWith("/family"),
      },
      {
        name: "Zigo Mağaza",
        href: "/store",
        icon: ShoppingBag,
        isActive: pathname.startsWith("/store"),
      },
      {
        name: "Öğretmen Bul",
        href: "/teacher/lessons",
        icon: MessageSquare,
        isActive: pathname.startsWith("/teacher/lessons"),
      },
      {
        name: "Zigo Oyun Salonu",
        href: "/games",
        icon: Gamepad2,
        isActive: pathname.startsWith("/games"),
      },
    );
  }

  // Account links (authenticated users only)
  const accountNavItems = isGuest
    ? []
    : [
        {
          name: "Bildirimler",
          href: "/notifications",
          icon: Bell,
          badge: unreadCount > 0 ? unreadCount : undefined,
          isActive: pathname.startsWith("/notifications"),
        },
        {
          name: "Profilim",
          href: "/profile",
          icon: User,
          isActive: pathname.startsWith("/profile"),
        },
      ];

  if (isPlatformAdmin) {
    accountNavItems.push({
      name: "Yönetici Paneli",
      href: "/admin",
      icon: Shield,
      badge: undefined,
      isActive: pathname.startsWith("/admin"),
    });
  }

  return (
    <div className="flex flex-col h-full justify-between">
      {/* Brand Header */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link href="/" onClick={onNavigate} className="tap-scale flex items-center gap-2 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#0047FF] to-violet-600 text-white font-black text-lg shadow-md group-hover:scale-105 transition-transform">
              Z
            </div>
            <span className="text-2xl font-black tracking-tight text-night">Zigo</span>
          </Link>

          <div className="flex items-center gap-1.5">
            {roleAccentLabel ? (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-black text-slate-700">
                {roleAccentLabel}
              </span>
            ) : null}
            {isMobileDrawer && onClose ? (
              <button
                aria-label="Menüyü kapat"
                className="tap-scale flex size-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                onClick={onClose}
                type="button"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Quick Create CTA (Teachers/Creators) */}
        {canCreateSocialPost || isPlatformAdmin ? (
          <Link
            href="/create"
            onClick={onNavigate}
            className="tap-scale flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0047FF] to-violet-600 px-4 py-3 text-sm font-black text-white shadow-md hover:brightness-105 transition active:scale-95"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Paylaşım</span>
          </Link>
        ) : viewerRole === "student" ? (
          <Link
            href="/create"
            onClick={onNavigate}
            className="tap-scale flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:brightness-105 transition active:scale-95"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Soru & Not Paylaş</span>
          </Link>
        ) : null}

        {/* Main Navigation */}
        <nav className="space-y-1">
          <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
            Gezinme
          </p>
          <div className="space-y-0.5 pt-1">
            {mainNavItems.map((item) => (
              <NavLink key={item.href} {...item} onNavigate={onNavigate} />
            ))}
          </div>
        </nav>

        {/* Role Navigation */}
        {roleNavItems.length > 0 ? (
          <nav className="space-y-1 pt-2 border-t border-slate-100">
            <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
              Çalışma Alanım
            </p>
            <div className="space-y-0.5 pt-1">
              {roleNavItems.map((item) => (
                <NavLink key={item.href} {...item} onNavigate={onNavigate} />
              ))}
            </div>
          </nav>
        ) : null}

        {/* Account & Platform Navigation */}
        <nav className="space-y-1 pt-2 border-t border-slate-100">
          <p className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
            {isGuest ? "Hesap" : "Hesabım"}
          </p>
          <div className="space-y-0.5 pt-1">
            {accountNavItems.map((item) => (
              <NavLink key={item.href} {...item} onNavigate={onNavigate} />
            ))}
            {viewerRole !== "guest" || isPlatformAdmin ? (
              <div>
                <button
                  aria-busy={isSigningOut}
                  className="tap-scale group flex w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left text-sm font-bold text-rose-600 transition-all hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                  data-testid="sidebar-sign-out"
                  disabled={isSigningOut}
                  onClick={async () => {
                    if (isSigningOut) return;
                    setIsSigningOut(true);
                    setSignOutError("");
                    const result = await performSignOut();
                    if (!result.ok) {
                      setSignOutError(
                        result.reason === "connection" ? m.signOut.connectionFailed : m.signOut.failed,
                      );
                      setIsSigningOut(false);
                    }
                  }}
                  type="button"
                >
                  <LogOut className="h-4.5 w-4.5 text-rose-500 transition-transform group-hover:scale-110" />
                  <span className="truncate">{isSigningOut ? m.signOut.signingOut : m.signOut.label}</span>
                </button>
                {signOutError ? (
                  <p className="px-3.5 pt-1 text-xs font-bold text-rose-600">{signOutError}</p>
                ) : null}
              </div>
            ) : (
              <NavLink
                href="/auth"
                icon={LogIn}
                isActive={pathname.startsWith("/auth")}
                name={m.common.signIn}
                onNavigate={onNavigate}
              />
            )}
          </div>
        </nav>
      </div>

      {/* Bottom Card: Zigo Plus Promo */}
      <div className="mt-4 pt-3 border-t border-slate-100 space-y-3">
        <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50/80 via-white to-fuchsia-50/80 p-3.5 shadow-xs">
          <div className="flex items-center gap-1.5 text-violet-700">
            <Crown className="h-4 w-4" />
            <span className="text-xs font-black uppercase tracking-wider">Zigo Plus</span>
          </div>
          <p className="mt-1 text-xs font-black text-night leading-tight">
            Ayrıcalıkları Keşfet
          </p>
          <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
            Ücretsiz tam deneme & %50 fırsat.
          </p>
          <Link
            href="/pricing"
            onClick={onNavigate}
            className="tap-scale mt-2.5 block text-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-black text-white shadow-xs hover:brightness-105 transition"
          >
            Planları Gör ✨
          </Link>
        </div>

        {!isInstalled && (
          <button
            type="button"
            onClick={handleInstallClick}
            className="tap-scale flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/80 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition shadow-2xs"
            title="Zigo'yu masaüstüne yükleyin"
          >
            <Download className="size-3.5 text-indigo-600" />
            <span>Masaüstüne Yükle (PWA)</span>
          </button>
        )}

        <div className="px-2 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-400">
          <span className="whitespace-nowrap">Zigo v{APP_VERSION}</span>
          <div className="flex items-center gap-1.5">
            <a
              href={GOOGLE_PLAY_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-indigo-600 transition"
              title="Google Play Store Android Uygulaması"
            >
              Android
            </a>
            <span>·</span>
            <Link href="/legal/terms" onClick={onNavigate} className="hover:text-slate-600">Koşullar</Link>
            <span>·</span>
            <Link href="/legal/privacy" onClick={onNavigate} className="hover:text-slate-600">Gizlilik</Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function NavLink({
  name,
  href,
  icon: Icon,
  isActive,
  badge,
  onNavigate,
}: {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  isActive: boolean;
  badge?: number;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={`tap-scale group relative flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all ${
        isActive
          ? "bg-violet-50 text-[#0047FF] shadow-xs font-black"
          : "text-slate-600 hover:bg-slate-50 hover:text-night"
      }`}
    >
      <div className="flex items-center gap-3">
        <Icon
          className={`h-4.5 w-4.5 transition-transform group-hover:scale-110 ${
            isActive ? "text-[#0047FF]" : "text-slate-400 group-hover:text-slate-600"
          }`}
        />
        <span className="truncate">{name}</span>
      </div>

      {badge ? (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-black text-white">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}

      {isActive ? (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#0047FF]" />
      ) : null}
    </Link>
  );
}
