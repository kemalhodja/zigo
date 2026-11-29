import { getMessages } from "@/lib/i18n";
import type { Messages } from "@/lib/i18n/types";
import type { UserRole } from "@/lib/supabase/database.types";

export type ViewerRole = UserRole | "guest";

const CREATOR_VIEWER_ROLES: ReadonlySet<ViewerRole> = new Set<ViewerRole>([
  "teacher",
  "platform",
  "education_institution",
  "education_platform",
  "publisher",
]);

/** Returns true for all creator/educator roles mapped to Teacher Studio styling. */
export function isCreatorViewerRole(role: ViewerRole | UserRole | null | undefined): boolean {
  return Boolean(role && CREATOR_VIEWER_ROLES.has(role));
}

export function getRoleThemeClass(role: ViewerRole) {
  if (role === "student") return "role-theme-student";
  if (role === "parent") return "role-theme-parent";
  if (isCreatorViewerRole(role)) return "role-theme-teacher";
  return "role-theme-guest";
}

export function getRoleAccentLabel(
  role: ViewerRole,
  messages: Messages = getMessages(),
  options?: { isPlatformAdmin?: boolean; organizationType?: string | null },
) {
  const roles = messages.roles;
  if (options?.isPlatformAdmin) return roles.platformAdmin;
  if (options?.organizationType === "yayinevi" || role === "publisher") return roles.publisher ?? "Yayınevi";
  if (options?.organizationType === "egitim_platformu" || role === "education_platform" || role === "platform") {
    return roles.platform ?? "Eğitim Platformu";
  }
  if (
    options?.organizationType === "egitim_kurumu" ||
    options?.organizationType === "kurs" ||
    options?.organizationType === "okul" ||
    role === "education_institution"
  ) {
    if (options?.organizationType === "kurs") return "Kurs";
    return roles.institution ?? "Eğitim Kurumu";
  }
  if (role === "student") return roles.student;
  if (role === "parent") return roles.parent;
  if (role === "teacher") return roles.teacher;
  return roles.guest;
}

export function getRoleThemeColor(role: ViewerRole) {
  if (role === "student") return "#7C3AED";
  if (role === "parent") return "#0891B2";
  if (isCreatorViewerRole(role)) return "#101828";
  return "#7C3AED";
}
