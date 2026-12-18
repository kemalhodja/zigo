import "./globals.css";

import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
import { Inter_Tight,Plus_Jakarta_Sans } from "next/font/google";
import Script from "next/script";
import { cache } from "react";

import { AppShell } from "@/components/app-shell";
import { AuthSessionKeepAlive } from "@/components/auth-session-keepalive";
import { OfflineIndicator } from "@/components/offline-indicator";
import { AnalyticsProvider } from "@/components/providers/analytics-provider";
import { ScrollReset } from "@/components/scroll-reset";
import { JsonLd } from "@/components/seo/json-ld";
import { ToastProvider } from "@/components/ui/toast-system";

const PwaInstallBanner = dynamic(
  () => import("@/components/pwa-install-banner").then((m) => m.PwaInstallBanner),
);
const OneSignalProvider = dynamic(
  () => import("@/components/providers/onesignal-provider").then((m) => m.OneSignalProvider),
);
import { hasSupabaseEnv } from "@/lib/config";
import { isCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getUserInterestAreaIds } from "@/lib/domain/profiles";
import { getCachedUserProfile } from "@/lib/domain/profiles.server";
import { getRoleAccentLabel, getRoleThemeClass, getRoleThemeColor, type ViewerRole } from "@/lib/domain/role-theme";
import { getUnreadNotificationCount } from "@/lib/domain/social";
import { getUserSubscription } from "@/lib/domain/subscription";
import { getTeacherInboxCount } from "@/lib/domain/teacher-inbox";
import { type CustomShortcut, parseShortcutPreferences } from "@/lib/domain/user-shortcuts";
import { LocaleProvider } from "@/lib/i18n/locale-context";
import { getServerMessages } from "@/lib/i18n/server";
import { getServerLocale } from "@/lib/i18n/server-locale";
import { createClient } from "@/lib/supabase/server";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-jakarta",
  display: "swap",
  preload: true,
});

const interTight = Inter_Tight({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter-tight",
  display: "swap",
  preload: true,
});

export async function generateMetadata(): Promise<Metadata> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.zigo.com.tr";
  const titleDefault = "Zigo | Türkiye'nin Eğitim Sosyal Ağı - LGS & YKS Puan Hesaplama";
  const titleTemplate = "%s | Zigo";
  const description =
    "Zigo; öğrenciler, veliler ve öğretmenler için yeni nesil eğitim sosyal ağıdır. MEB ve ÖSYM güncel standart katsayılarıyla 2026 LGS ve YKS (TYT-AYT) puan hesaplama, online soru çözümü, zeka oyunları ve rehberlik.";

  const keywords = [
    "zigo",
    "zigo eğitim",
    "lgs puan hesaplama",
    "yks puan hesaplama",
    "lgs puan hesaplama 2026",
    "yks puan hesaplama 2026",
    "tyt ayt puan hesaplama",
    "obp hesaplama",
    "kırık obp hesaplama",
    "e-okul",
    "yök atlas",
    "ogm materyal",
    "öğrenci koçluğu",
    "özel ders talebi",
    "eğitim sosyal ağı",
    "soru çözümü",
    "online deneme sınavı",
    "zeka oyunları",
    "odak odası",
  ];

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: titleDefault,
      template: titleTemplate,
    },
    description,
    keywords,
    applicationName: "Zigo",
    category: "education",
    creator: "Zigo Education Team",
    publisher: "Zigo",
    verification: {
      google: "HUPbNacF1mA93uceh0NCkvYNZyEVEcg93dJ1Y4TKgSk",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-video-preview": -1,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: "Zigo",
    },
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml" },
        { url: "/icon-maskable.svg", type: "image/svg+xml" },
      ],
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    manifest: "/manifest.json",
    openGraph: {
      title: titleDefault,
      description,
      siteName: "Zigo",
      type: "website",
      locale: "tr_TR",
      url: baseUrl,
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          alt: "Zigo Eğitim Platformu - LGS ve YKS Puan Hesaplama",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: titleDefault,
      description,
      images: ["/og-image.jpg"],
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const shellState = await getShellState();

  return {
    themeColor: getRoleThemeColor(shellState.viewerRole),
    colorScheme: "light",
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    interactiveWidget: "resizes-content",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [shellState, locale, messages] = await Promise.all([
    getShellState(),
    getServerLocale(),
    getServerMessages(),
  ]);
  const supabaseOrigin = (() => {
    try {
      return process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : null;
    } catch {
      return null;
    }
  })();

  return (
    <html lang={locale}>
      <head>
        <meta name="color-scheme" content="light only" />
        <meta name="darkreader-lock" />
        {supabaseOrigin ? (
          <>
            <link rel="preconnect" href={supabaseOrigin} crossOrigin="" />
            <link rel="dns-prefetch" href={supabaseOrigin} />
          </>
        ) : null}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var h=window.location.hash||"";if(h&&(h.indexOf("access_token")!==-1||h.indexOf("type=recovery")!==-1||h.indexOf("error")!==-1)){window.__ZIGO_RECOVERY_HASH__=h;try{sessionStorage.setItem("zigo_recovery_hash",h)}catch(e){}}}catch(e){}})();`,
          }}
        />
      </head>
      <body className={`${jakarta.variable} ${interTight.variable} font-sans antialiased ${getRoleThemeClass(shellState.viewerRole)}`}>
        <JsonLd />
        <LocaleProvider initialLocale={locale}>
          <ToastProvider>
            <OfflineIndicator />
            <ScrollReset />
            <AnalyticsProvider />
            <AuthSessionKeepAlive />
            <OneSignalProvider userId={shellState.userId} userRole={shellState.viewerRole} />
            <PwaInstallBanner />
            <AppShell
              canCreateSocialPost={shellState.canCreateSocialPost}
              initialShortcuts={shellState.initialShortcuts}
              isPreviewMode={!hasSupabaseEnv()}
              isPlatformAdmin={shellState.isPlatformAdmin}
              roleAccentLabel={getRoleAccentLabel(shellState.viewerRole, messages, {
                isPlatformAdmin: shellState.isPlatformAdmin,
              })}
              streakDays={shellState.streakDays}
              teacherInboxCount={shellState.teacherInboxCount}
              totalPoints={shellState.totalPoints}
              unreadCount={shellState.unreadCount}
              userId={shellState.userId}
              viewerRole={shellState.viewerRole}
            >
              {children}
            </AppShell>
          </ToastProvider>
        </LocaleProvider>
        {process.env.NODE_ENV === "production" ? (
          <Script id="zigo-service-worker" strategy="afterInteractive">
            {`
              if ("serviceWorker" in navigator) {
                window.addEventListener("load", function () {
                  navigator.serviceWorker.register("/sw.js").catch(function () {});
                });
              }
            `}
          </Script>
        ) : null}
      </body>
    </html>
  );
}

const getShellState = cache(async () => {
  if (!hasSupabaseEnv()) {
    return { canCreateSocialPost: false, unreadCount: 0, teacherInboxCount: 0, streakDays: 0, totalPoints: 0, viewerRole: "guest" as ViewerRole, isPlatformAdmin: false, userId: undefined as string | undefined, initialShortcuts: [] as CustomShortcut[] };
  }

  try {
    const profile = await getCachedUserProfile();
    if (!profile) {
      return { canCreateSocialPost: false, unreadCount: 0, teacherInboxCount: 0, streakDays: 0, totalPoints: 0, viewerRole: "guest" as ViewerRole, isPlatformAdmin: false, userId: undefined as string | undefined, initialShortcuts: [] as CustomShortcut[] };
    }

    const supabase = await createClient();
    
    const [teacherInboxCount, isPlatformAdmin, interestAreas, unreadCount, subscription] = await Promise.all([
      profile.role === "teacher" ? getTeacherInboxCount(supabase, profile.id) : Promise.resolve(0),
      isCurrentUserPlatformAdmin(supabase),
      profile.role === "teacher" && profile.is_verified ? getUserInterestAreaIds(supabase, profile.id) : Promise.resolve([]),
      getUnreadNotificationCount(supabase, profile.id),
      getUserSubscription(supabase, profile.id),
    ]);

    const isSubscribed = Boolean(subscription.isPremium || profile.is_premium === true);
    const isCreatorOrgRole =
      profile.role === "education_institution" ||
      profile.role === "education_platform" ||
      profile.role === "publisher";
    const canCreateSocialPost =
      !profile.social_interactions_blocked &&
      ((profile.role === "teacher" && profile.is_verified && interestAreas.length > 0) ||
        isCreatorOrgRole ||
        ((profile.role === "student" || profile.role === "parent") && isSubscribed));
    const viewerRole = profile.role as ViewerRole;
    const initialShortcuts = parseShortcutPreferences(
      (profile as { shortcut_preferences?: unknown }).shortcut_preferences,
      viewerRole,
      { canCreateSocialPost, isPlatformAdmin },
    );

    return {
      canCreateSocialPost,
      unreadCount,
      teacherInboxCount,
      streakDays: profile.streak_days ?? 0,
      totalPoints: profile.total_points ?? 0,
      viewerRole,
      isPlatformAdmin,
      userId: profile.id,
      initialShortcuts,
    };
  } catch {
    return { canCreateSocialPost: false, unreadCount: 0, teacherInboxCount: 0, streakDays: 0, totalPoints: 0, viewerRole: "guest" as ViewerRole, isPlatformAdmin: false, userId: undefined as string | undefined, initialShortcuts: [] as CustomShortcut[] };
  }
});
