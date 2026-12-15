export const FAMILY_LINK_REQUEST_TTL_DAYS = 7;

export type ParentStudentLinkStatus =
  | "pending_student_approval"
  | "pending_parent_approval"
  | "active"
  | "revoked";

export function normalizeLinkIdentifier(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

export function isEmailIdentifier(raw: string): boolean {
  const normalized = normalizeLinkIdentifier(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized);
}

export function computeFamilyLinkExpiry(now = new Date()): string {
  return new Date(now.getTime() + FAMILY_LINK_REQUEST_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function isFamilyLinkExpired(expiresAt: string | Date, now = new Date()): boolean {
  const exp = new Date(expiresAt).getTime();
  if (Number.isNaN(exp)) return true;
  return now.getTime() > exp;
}
