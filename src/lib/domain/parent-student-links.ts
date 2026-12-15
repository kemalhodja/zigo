import { randomInt } from "node:crypto";

export const FAMILY_LINK_CODE_LENGTH = 6;
export const FAMILY_LINK_CODE_TTL_HOURS = 24;

// Exclude ambiguous characters (0/O, 1/I/L) for clearer reading
const LINK_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type ParentStudentLinkStatus =
  | "code_generated"
  | "pending_student_approval"
  | "active"
  | "revoked";

export function normalizeFamilyLinkCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isFamilyLinkCodeValid(raw: string): boolean {
  const normalized = normalizeFamilyLinkCode(raw);
  return normalized.length === FAMILY_LINK_CODE_LENGTH;
}

export function generateFamilyLinkCode(): string {
  let code = "";
  for (let i = 0; i < FAMILY_LINK_CODE_LENGTH; i += 1) {
    code += LINK_ALPHABET[randomInt(0, LINK_ALPHABET.length)];
  }
  return code;
}

export function computeFamilyLinkExpiry(now = new Date()): string {
  return new Date(now.getTime() + FAMILY_LINK_CODE_TTL_HOURS * 60 * 60 * 1000).toISOString();
}

export function isFamilyLinkExpired(expiresAt: string | Date, now = new Date()): boolean {
  const exp = new Date(expiresAt).getTime();
  if (Number.isNaN(exp)) return true;
  return now.getTime() > exp;
}
