import { describe, expect, it } from "vitest";

import {
  computeFamilyLinkExpiry,
  isEmailIdentifier,
  isFamilyLinkExpired,
  normalizeLinkIdentifier,
} from "./parent-student-links";

describe("parent-student-links domain", () => {
  it("normalizes email and name/handle identifiers", () => {
    expect(normalizeLinkIdentifier("  @ayse.yilmaz  ")).toBe("ayse.yilmaz");
    expect(normalizeLinkIdentifier(" veli@zigo.com.tr ")).toBe("veli@zigo.com.tr");
    expect(isEmailIdentifier("veli@zigo.com.tr")).toBe(true);
    expect(isEmailIdentifier("@veli")).toBe(false);
  });

  it("detects request expiry accurately", () => {
    const now = new Date("2026-12-16T00:00:00Z");
    const expiry = computeFamilyLinkExpiry(now);
    expect(isFamilyLinkExpired(expiry, new Date("2026-12-20T00:00:00Z"))).toBe(false);
    expect(isFamilyLinkExpired(expiry, new Date("2026-12-24T00:00:01Z"))).toBe(true);
    expect(isFamilyLinkExpired("invalid-date", now)).toBe(true);
  });
});
