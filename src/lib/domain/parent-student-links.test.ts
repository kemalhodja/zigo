import { describe, expect, it } from "vitest";

import {
  computeFamilyLinkExpiry,
  FAMILY_LINK_CODE_LENGTH,
  generateFamilyLinkCode,
  isFamilyLinkCodeValid,
  isFamilyLinkExpired,
  normalizeFamilyLinkCode,
} from "./parent-student-links";

describe("parent-student-links domain", () => {
  it("generates unambiguous 6-character uppercase codes", () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateFamilyLinkCode();
      expect(code).toHaveLength(FAMILY_LINK_CODE_LENGTH);
      expect(isFamilyLinkCodeValid(code)).toBe(true);
      expect(code).not.toMatch(/[01OIL]/);
    }
  });

  it("normalizes and validates user-entered codes", () => {
    expect(normalizeFamilyLinkCode(" a7k-9m2 ")).toBe("A7K9M2");
    expect(isFamilyLinkCodeValid("a7k-9m2")).toBe(true);
    expect(isFamilyLinkCodeValid("abc")).toBe(false);
    expect(isFamilyLinkCodeValid("ABCDEFG")).toBe(false);
  });

  it("detects code expiry accurately", () => {
    const now = new Date("2026-12-16T00:00:00Z");
    const expiry = computeFamilyLinkExpiry(now);
    expect(isFamilyLinkExpired(expiry, new Date("2026-12-16T12:00:00Z"))).toBe(false);
    expect(isFamilyLinkExpired(expiry, new Date("2026-12-17T00:00:01Z"))).toBe(true);
    expect(isFamilyLinkExpired("invalid-date", now)).toBe(true);
  });
});
