import { z } from "zod";

import { isCreatorViewerRole, type ViewerRole } from "@/lib/domain/role-theme";

export const MAX_CUSTOM_SHORTCUTS = 6;

export const SHORTCUT_ICON_KEYS = [
  "sparkles",
  "clock",
  "brain",
  "gamepad",
  "trophy",
  "calculator",
  "bookmark",
  "calendar",
  "book",
  "message",
  "users",
  "pen",
  "radio",
  "file",
  "star",
  "compass",
] as const;

export type ShortcutIconKey = (typeof SHORTCUT_ICON_KEYS)[number];

export const SHORTCUT_COLOR_KEYS = [
  "crystal",
  "violet",
  "emerald",
  "amber",
  "rose",
  "cyan",
] as const;

export type ShortcutColorKey = (typeof SHORTCUT_COLOR_KEYS)[number];

export type CustomShortcut = {
  id: string;
  href: string;
  label: string;
  icon: ShortcutIconKey;
  color: ShortcutColorKey;
  requiresPlus?: boolean;
};

export type ShortcutCatalogItem = CustomShortcut & {
  description: string;
};

export type ShortcutPreferencesPayload = {
  version: 1;
  items: CustomShortcut[];
};

export type ShortcutRoleOptions = {
  canCreateSocialPost?: boolean;
  isPlatformAdmin?: boolean;
};

export const customShortcutSchema = z.object({
  id: z.string().trim().min(1).max(200),
  href: z.string().trim().min(1).max(160),
  label: z.string().trim().min(2).max(28),
  icon: z.enum(SHORTCUT_ICON_KEYS),
  color: z.enum(SHORTCUT_COLOR_KEYS).default("crystal"),
  requiresPlus: z.boolean().optional(),
});

export const updateShortcutsSchema = z.object({
  items: z.array(customShortcutSchema).max(MAX_CUSTOM_SHORTCUTS),
});

const BLOCKED_PATH_PREFIXES = ["/api", "/auth", "/setup", "/billing", "/_next"] as const;
const STUDENT_ONLY_PREFIXES = [
  "/student",
  "/learn",
  "/focus",
  "/reviews",
  "/duels",
  "/rooms",
  "/plan",
  "/badges",
  "/avatar",
] as const;
const PARENT_ONLY_PREFIXES = ["/parent", "/family"] as const;
const SHARED_STUDY_PREFIXES = [
  "/explore",
  "/konular",
  "/areas",
  "/tag",
  "/quizzes",
  "/questions",
  "/profile",
  "/collections",
  "/notifications",
  "/yks-puan-hesaplama",
  "/lgs-puan-hesaplama",
  "/exams",
  "/ai-mentor",
  "/pricing",
  "/micro",
  "/sparks",
  "/post",
  "/help",
] as const;

/** Normalizes internal route paths and rejects non-internal, malformed, or unsafe targets. */
export function normalizeShortcutHref(rawHref: string): string | null {
  const trimmed = rawHref.trim();
  if (!trimmed || !trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  if (/[\r\n\t\\<>]|javascript:|data:/i.test(trimmed) || trimmed.includes("..")) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, "https://zigo.local");
    if (parsed.origin !== "https://zigo.local") {
      return null;
    }
    const cleanPathname = parsed.pathname.length > 1 ? parsed.pathname.replace(/\/+$/, "") : parsed.pathname;
    const normalized = `${cleanPathname}${parsed.search}`;
    return normalized.length <= 160 ? normalized : null;
  } catch {
    return null;
  }
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Validates whether an internal Zigo path is permitted for the given role. */
export function isAllowedShortcutPath(
  rawHref: string,
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): boolean {
  const normalized = normalizeShortcutHref(rawHref);
  if (!normalized) return false;

  const pathname = normalized.split("?")[0] ?? "/";
  if (BLOCKED_PATH_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return false;
  }

  const isAdmin = Boolean(options?.isPlatformAdmin);
  if (matchesPrefix(pathname, "/admin")) {
    return isAdmin;
  }

  if (pathname === "/") {
    return true;
  }

  if (matchesPrefix(pathname, "/teacher")) {
    if (isCreatorViewerRole(viewerRole) || isAdmin) {
      return true;
    }
    return viewerRole === "parent" && pathname === "/teacher/lessons";
  }

  if (matchesPrefix(pathname, "/classes")) {
    return isCreatorViewerRole(viewerRole) || viewerRole === "student" || isAdmin;
  }

  if (matchesPrefix(pathname, "/create")) {
    return isCreatorViewerRole(viewerRole) || viewerRole === "student" || isAdmin;
  }

  if (matchesPrefix(pathname, "/store")) {
    return viewerRole === "student" || viewerRole === "parent" || isAdmin;
  }

  if (matchesPrefix(pathname, "/games")) {
    return viewerRole === "student" || viewerRole === "parent" || isCreatorViewerRole(viewerRole) || isAdmin;
  }

  if (PARENT_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return viewerRole === "parent" || isAdmin;
  }

  if (STUDENT_ONLY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix))) {
    return viewerRole === "student" || isAdmin;
  }

  return SHARED_STUDY_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** Sanitizes user-entered shortcut labels to keep UI crisp and prevent injection. */
export function sanitizeShortcutLabel(label: string): string {
  return label
    .replaceAll(/[<>`]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim()
    .slice(0, 28);
}

/** Returns curated shortcut catalog items available to the viewer's role. */
export function getShortcutCatalogForRole(
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): ShortcutCatalogItem[] {
  const items: ShortcutCatalogItem[] = [];

  if (options?.isPlatformAdmin) {
    items.push({
      id: "admin-panel",
      href: "/admin",
      label: "Yönetici Paneli",
      description: "Onay merkezi, finans ve moderasyon",
      icon: "sparkles",
      color: "rose",
    });
  }

  if (viewerRole === "student") {
    items.push(
      {
        id: "focus",
        href: "/focus",
        label: "Odak & Pomodoro",
        description: "Zamanlayıcıyla verimli ders çalış",
        icon: "clock",
        color: "violet",
      },
      {
        id: "reviews",
        href: "/reviews",
        label: "Günlük Tekrar",
        description: "Aralıklı tekrar kartlarını çöz",
        icon: "brain",
        color: "emerald",
      },
      {
        id: "ai-mentor",
        href: "/ai-mentor",
        label: "AI Mentor",
        description: "Kişisel yapay zeka ders koçu",
        icon: "sparkles",
        color: "crystal",
      },
      {
        id: "yks-calc",
        href: "/yks-puan-hesaplama",
        label: "YKS Puan",
        description: "TYT / AYT net ve sıralama hesapla",
        icon: "calculator",
        color: "crystal",
      },
      {
        id: "lgs-calc",
        href: "/lgs-puan-hesaplama",
        label: "LGS Puan",
        description: "Güncel katsayılarla LGS puanı",
        icon: "calculator",
        color: "cyan",
      },
      {
        id: "exams",
        href: "/exams",
        label: "Sınav Sayacı",
        description: "YKS ve LGS kalan gün takibi",
        icon: "calendar",
        color: "amber",
      },
      {
        id: "duels",
        href: "/duels",
        label: "Düellolar",
        description: "Rakiplerle canlı bilgi yarışı",
        icon: "trophy",
        color: "rose",
      },
      {
        id: "quizzes",
        href: "/quizzes",
        label: "Mini Testler",
        description: "Konu testleri çöz, puan kazan",
        icon: "pen",
        color: "emerald",
      },
      {
        id: "games",
        href: "/games",
        label: "Zeka Oyunları",
        description: "Sudoku, Kelime, 2048 ve daha fazlası",
        icon: "gamepad",
        color: "amber",
        requiresPlus: true,
      },
      {
        id: "rooms",
        href: "/rooms",
        label: "Odak Odaları",
        description: "Sessiz odada birlikte ders çalış",
        icon: "users",
        color: "violet",
      },
      {
        id: "plan",
        href: "/plan",
        label: "Çalışma Planı",
        description: "Haftalık ders çalışma programın",
        icon: "calendar",
        color: "crystal",
      },
      {
        id: "saved",
        href: "/collections",
        label: "Kaydedilenler",
        description: "Kaydettiğin ders notları ve postlar",
        icon: "bookmark",
        color: "amber",
      },
      {
        id: "questions",
        href: "/questions",
        label: "Soru Sor",
        description: "Öğretmenlere soru gönder",
        icon: "message",
        color: "cyan",
      },
      {
        id: "badges",
        href: "/badges",
        label: "Rozetlerim",
        description: "Başarımlar ve seri hedefleri",
        icon: "star",
        color: "violet",
      },
    );
  } else if (viewerRole === "parent") {
    items.push(
      {
        id: "parent-hub",
        href: "/parent",
        label: "Veli Paneli",
        description: "Öğrenci gelişimi ve günlük özet",
        icon: "users",
        color: "cyan",
      },
      {
        id: "family",
        href: "/family",
        label: "Aile & Çocuklar",
        description: "Bağlı öğrenci profillerini yönet",
        icon: "users",
        color: "emerald",
      },
      {
        id: "find-teacher",
        href: "/teacher/lessons",
        label: "Özel Ders Bul",
        description: "Onaylı öğretmenlere talep gönder",
        icon: "message",
        color: "amber",
      },
      {
        id: "store",
        href: "/store",
        label: "Ödül Onayları",
        description: "Çocuğunun ödül taleplerini onayla",
        icon: "star",
        color: "violet",
      },
      {
        id: "questions",
        href: "/questions",
        label: "Sorular",
        description: "Öğretmen soru-cevap akışı",
        icon: "message",
        color: "crystal",
      },
      {
        id: "lgs-calc",
        href: "/lgs-puan-hesaplama",
        label: "LGS Puan",
        description: "LGS puan hesaplama aracı",
        icon: "calculator",
        color: "cyan",
      },
      {
        id: "yks-calc",
        href: "/yks-puan-hesaplama",
        label: "YKS Puan",
        description: "YKS puan hesaplama aracı",
        icon: "calculator",
        color: "crystal",
      },
      {
        id: "saved",
        href: "/collections",
        label: "Kaydedilenler",
        description: "Kaydedilen içerikler ve rehberler",
        icon: "bookmark",
        color: "amber",
      },
    );
  } else if (isCreatorViewerRole(viewerRole)) {
    items.push({
      id: "teacher-studio",
      href: "/teacher",
      label: "Stüdyo Paneli",
      description: "Eğitmen merkezi ve genel özet",
      icon: "sparkles",
      color: "crystal",
    });

    if (options?.canCreateSocialPost || options?.isPlatformAdmin) {
      items.push({
        id: "create-post",
        href: "/create",
        label: "Yeni Paylaşım",
        description: "Not, görsel veya kısa tanıtım videosu",
        icon: "pen",
        color: "violet",
      });
    }

    items.push(
      {
        id: "teacher-live",
        href: "/teacher/live",
        label: "Canlı Quiz",
        description: "Sınıfla anlık canlı bilgi yarışması",
        icon: "radio",
        color: "rose",
      },
      {
        id: "teacher-homework",
        href: "/teacher/homework",
        label: "Ödev Yönetimi",
        description: "Öğrencilere ödev ver ve takip et",
        icon: "file",
        color: "emerald",
      },
      {
        id: "teacher-written-exam",
        href: "/teacher/written-exam",
        label: "Yazılı Sınav",
        description: "Yazılı sınav kağıdı ve optik",
        icon: "pen",
        color: "amber",
      },
      {
        id: "teacher-exit-tickets",
        href: "/teacher/exit-tickets",
        label: "Çıkış Kartı",
        description: "Ders sonu anlama kontrolleri",
        icon: "file",
        color: "cyan",
      },
      {
        id: "teacher-lessons",
        href: "/teacher/lessons",
        label: "Ders Talepleri",
        description: "Velilerden gelen özel ders mesajları",
        icon: "message",
        color: "amber",
      },
      {
        id: "teacher-schedule",
        href: "/teacher/schedule",
        label: "Ders Programı",
        description: "Haftalık özel ders takvimi",
        icon: "calendar",
        color: "crystal",
      },
      {
        id: "teacher-students",
        href: "/teacher/students",
        label: "Öğrencilerim",
        description: "Öğrenci listesi ve ilerleme",
        icon: "users",
        color: "violet",
      },
      {
        id: "teacher-taboo",
        href: "/teacher/taboo-decks",
        label: "Tabu Desteleri",
        description: "Özel eğitim tabu kart desteleri",
        icon: "gamepad",
        color: "emerald",
      },
      {
        id: "quizzes-create",
        href: "/quizzes/create",
        label: "Quiz Hazırla",
        description: "Yeni etkileşimli test oluştur",
        icon: "pen",
        color: "violet",
      },
      {
        id: "classes",
        href: "/classes",
        label: "Sınıf Grupları",
        description: "Sınıf ve grup yönetimi",
        icon: "users",
        color: "cyan",
      },
      {
        id: "questions",
        href: "/questions",
        label: "Sorular",
        description: "Öğrenci sorularını yanıtla",
        icon: "message",
        color: "crystal",
      },
    );
  } else {
    items.push(
      {
        id: "explore",
        href: "/explore",
        label: "Keşfet",
        description: "Dersler, konular ve eğitmenler",
        icon: "compass",
        color: "crystal",
      },
      {
        id: "konular",
        href: "/konular",
        label: "Konu Özetleri",
        description: "LGS & YKS konu anlatımları",
        icon: "book",
        color: "emerald",
      },
      {
        id: "yks-calc",
        href: "/yks-puan-hesaplama",
        label: "YKS Puan",
        description: "TYT / AYT puan ve sıralama hesapla",
        icon: "calculator",
        color: "violet",
      },
      {
        id: "lgs-calc",
        href: "/lgs-puan-hesaplama",
        label: "LGS Puan",
        description: "Güncel katsayılarla LGS hesaplama",
        icon: "calculator",
        color: "cyan",
      },
      {
        id: "pricing",
        href: "/pricing",
        label: "Zigo Plus",
        description: "Planlar ve ücretsiz deneme fırsatları",
        icon: "star",
        color: "amber",
      },
    );
  }

  return items;
}

/** Provides a 3-item one-tap starter preset tailored to the user's role. */
export function getStarterShortcutsForRole(
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): CustomShortcut[] {
  const catalog = getShortcutCatalogForRole(viewerRole, options);
  const preferredIds =
    viewerRole === "student"
      ? ["focus", "reviews", "yks-calc", "saved"]
      : viewerRole === "parent"
        ? ["parent-hub", "family", "find-teacher"]
        : isCreatorViewerRole(viewerRole)
          ? ["teacher-live", "teacher-homework", "teacher-lessons"]
          : ["konular", "yks-calc", "lgs-calc"];

  const picked: CustomShortcut[] = [];
  for (const id of preferredIds) {
    const match = catalog.find((item) => item.id === id);
    if (match) {
      picked.push({
        id: match.id,
        href: match.href,
        label: match.label,
        icon: match.icon,
        color: match.color,
        ...(match.requiresPlus ? { requiresPlus: true } : {}),
      });
    }
  }
  return picked.slice(0, MAX_CUSTOM_SHORTCUTS);
}

/** Suggests a clean default label and icon when pinning the currently open Zigo page. */
export function suggestShortcutFromLocation(
  pathname: string,
  search: string,
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): CustomShortcut | null {
  const rawHref = `${pathname}${search || ""}`;
  const normalized = normalizeShortcutHref(rawHref);
  if (!normalized || !isAllowedShortcutPath(normalized, viewerRole, options)) {
    return null;
  }

  const catalog = getShortcutCatalogForRole(viewerRole, options);
  const exactCatalogMatch = catalog.find((item) => item.href === normalized || item.href === pathname);
  if (exactCatalogMatch) {
    return {
      id: exactCatalogMatch.id,
      href: exactCatalogMatch.href,
      label: exactCatalogMatch.label,
      icon: exactCatalogMatch.icon,
      color: exactCatalogMatch.color,
      ...(exactCatalogMatch.requiresPlus ? { requiresPlus: true } : {}),
    };
  }

  if (pathname === "/") {
    return {
      id: "pin:/",
      href: "/",
      label: "Ana Akış",
      icon: "compass",
      color: "crystal",
    };
  }

  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const q = params.get("q")?.trim();
  if (pathname === "/explore" && q) {
    return {
      id: `pin:${normalized}`,
      href: normalized,
      label: sanitizeShortcutLabel(q) || "Keşfet Araması",
      icon: "compass",
      color: "crystal",
    };
  }

  const segments = pathname.split("/").filter(Boolean);
  const lastSegment = segments[segments.length - 1] ?? "sayfa";
  const readable = sanitizeShortcutLabel(
    decodeURIComponent(lastSegment)
      .replaceAll("-", " ")
      .replace(/\b\w/g, (ch) => ch.toUpperCase()),
  );

  const icon: ShortcutIconKey = pathname.startsWith("/konular")
    ? "book"
    : pathname.startsWith("/games")
      ? "gamepad"
      : pathname.startsWith("/quizzes")
        ? "pen"
        : pathname.startsWith("/teacher")
          ? "sparkles"
          : "bookmark";

  const color: ShortcutColorKey = pathname.startsWith("/konular")
    ? "emerald"
    : pathname.startsWith("/games")
      ? "amber"
      : "violet";

  return {
    id: `pin:${normalized}`,
    href: normalized,
    label: readable.length >= 2 ? readable : "Hızlı Sayfa",
    icon,
    color,
    ...(pathname.startsWith("/games") ? { requiresPlus: true } : {}),
  };
}

/** Sanitizes and deduplicates an array of shortcuts against role RBAC allowlists. */
export function sanitizeCustomShortcuts(
  input: unknown,
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): CustomShortcut[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const catalogByHref = new Map(
    getShortcutCatalogForRole(viewerRole, options).map((item) => [item.href, item]),
  );
  const seenHrefs = new Set<string>();
  const result: CustomShortcut[] = [];

  for (const rawItem of input) {
    const parsed = customShortcutSchema.safeParse(rawItem);
    if (!parsed.success) continue;

    const normalizedHref = normalizeShortcutHref(parsed.data.href);
    if (!normalizedHref || seenHrefs.has(normalizedHref)) continue;
    if (!isAllowedShortcutPath(normalizedHref, viewerRole, options)) continue;

    const label = sanitizeShortcutLabel(parsed.data.label);
    if (label.length < 2) continue;

    const catalogMatch = catalogByHref.get(normalizedHref);
    seenHrefs.add(normalizedHref);
    result.push({
      id: parsed.data.id.slice(0, 200),
      href: normalizedHref,
      label,
      icon: parsed.data.icon,
      color: parsed.data.color,
      ...((catalogMatch?.requiresPlus || normalizedHref.startsWith("/games"))
        ? { requiresPlus: true }
        : {}),
    });

    if (result.length >= MAX_CUSTOM_SHORTCUTS) {
      break;
    }
  }

  return result;
}

/** Reads shortcuts safely from `users.shortcut_preferences` JSON (`{ version, items }` or raw array). */
export function parseShortcutPreferences(
  raw: unknown,
  viewerRole: ViewerRole,
  options?: ShortcutRoleOptions,
): CustomShortcut[] {
  if (!raw || typeof raw !== "object") {
    return [];
  }

  const list = Array.isArray(raw)
    ? raw
    : "items" in raw && Array.isArray((raw as { items?: unknown }).items)
      ? (raw as { items: unknown[] }).items
      : [];

  return sanitizeCustomShortcuts(list, viewerRole, options);
}

/** Serializes validated shortcuts into the canonical `users.shortcut_preferences` JSON object. */
export function serializeShortcutPreferences(items: CustomShortcut[]): ShortcutPreferencesPayload {
  return {
    version: 1,
    items: items.slice(0, MAX_CUSTOM_SHORTCUTS),
  };
}
