import { describe, expect, it } from "vitest";

import {
  getShortcutCatalogForRole,
  getStarterShortcutsForRole,
  isAllowedShortcutPath,
  MAX_CUSTOM_SHORTCUTS,
  normalizeShortcutHref,
  parseShortcutPreferences,
  sanitizeCustomShortcuts,
  serializeShortcutPreferences,
  suggestShortcutFromLocation,
} from "@/lib/domain/user-shortcuts";

describe("user-shortcuts domain & RBAC", () => {
  it("normalizes safe internal paths and rejects external or malicious URLs", () => {
    expect(normalizeShortcutHref(" /konular/yks/matematik/turev/ ")).toBe("/konular/yks/matematik/turev");
    expect(normalizeShortcutHref("/explore?q=fizik")).toBe("/explore?q=fizik");
    expect(normalizeShortcutHref("https://evil.com")).toBeNull();
    expect(normalizeShortcutHref("//evil.com/phish")).toBeNull();
    expect(normalizeShortcutHref("/\\evil")).toBeNull();
    expect(normalizeShortcutHref("javascript:alert(1)")).toBeNull();
    expect(normalizeShortcutHref("/konular/../admin")).toBeNull();
  });

  it("enforces role-based path permissions for shortcuts", () => {
    expect(isAllowedShortcutPath("/focus", "student")).toBe(true);
    expect(isAllowedShortcutPath("/games/sudoku", "student")).toBe(true);
    expect(isAllowedShortcutPath("/teacher/live", "student")).toBe(false);
    expect(isAllowedShortcutPath("/parent", "student")).toBe(false);
    expect(isAllowedShortcutPath("/admin", "student")).toBe(false);

    expect(isAllowedShortcutPath("/parent", "parent")).toBe(true);
    expect(isAllowedShortcutPath("/games/sudoku", "parent")).toBe(true);
    expect(isAllowedShortcutPath("/teacher/lessons", "parent")).toBe(true);
    expect(isAllowedShortcutPath("/teacher/homework", "parent")).toBe(false);
    expect(isAllowedShortcutPath("/focus", "parent")).toBe(false);

    expect(isAllowedShortcutPath("/teacher/live", "teacher")).toBe(true);
    expect(isAllowedShortcutPath("/games", "teacher")).toBe(true);
    expect(isAllowedShortcutPath("/teacher/homework", "education_institution")).toBe(true);
    expect(isAllowedShortcutPath("/admin", "teacher", { isPlatformAdmin: true })).toBe(true);

    expect(isAllowedShortcutPath("/collections", "student")).toBe(true);
    expect(isAllowedShortcutPath("/saved", "student")).toBe(false);
    expect(isAllowedShortcutPath("/konular/lgs/matematik/carpanlar", "guest")).toBe(true);
    expect(isAllowedShortcutPath("/api/profile/shortcuts", "student")).toBe(false);
  });

  it("supports long pin IDs (up to 160-char paths) cleanly without Zod truncation/rejection", () => {
    const longTopicSlug = "a".repeat(120);
    const longHref = `/konular/yks/matematik/${longTopicSlug}`;
    expect(longHref.length).toBeLessThanOrEqual(160);
    const pinId = `pin:${longHref}`;
    expect(pinId.length).toBeGreaterThan(80);

    const sanitized = sanitizeCustomShortcuts(
      [
        {
          id: pinId,
          href: longHref,
          label: "Uzun Konu",
          icon: "book",
          color: "emerald",
        },
      ],
      "student",
    );
    expect(sanitized).toHaveLength(1);
    expect(sanitized[0]?.id).toBe(pinId);
  });

  it("provides role-tailored catalogs and starter packs", () => {
    const studentCatalog = getShortcutCatalogForRole("student");
    expect(studentCatalog.some((item) => item.href === "/focus")).toBe(true);
    expect(studentCatalog.find((item) => item.href === "/games")?.requiresPlus).toBe(true);

    const teacherCatalog = getShortcutCatalogForRole("teacher", { canCreateSocialPost: true });
    expect(teacherCatalog.some((item) => item.href === "/teacher/live")).toBe(true);
    expect(teacherCatalog.some((item) => item.href === "/create")).toBe(true);

    const starter = getStarterShortcutsForRole("student");
    expect(starter.length).toBeGreaterThan(0);
    expect(starter.length).toBeLessThanOrEqual(MAX_CUSTOM_SHORTCUTS);
  });

  it("suggests clean shortcut metadata from current location", () => {
    const topicSuggestion = suggestShortcutFromLocation(
      "/konular/yks/matematik/limit-sureklilik",
      "",
      "student",
    );
    expect(topicSuggestion).toMatchObject({
      href: "/konular/yks/matematik/limit-sureklilik",
      icon: "book",
      color: "emerald",
    });

    const searchSuggestion = suggestShortcutFromLocation("/explore", "?q=Fizik", "student");
    expect(searchSuggestion?.label).toBe("Fizik");
  });

  it("deduplicates, enforces max limit, and round-trips preferences safely", () => {
    const many = Array.from({ length: 10 }, (_, idx) => ({
      id: `item-${idx}`,
      href: idx === 0 ? "/focus" : idx === 1 ? "/focus" : `/konular/yks/mat/konu-${idx}`,
      label: `  Kısayol <${idx}>  `,
      icon: "sparkles",
      color: "violet",
    }));

    const sanitized = sanitizeCustomShortcuts(many, "student");
    expect(sanitized).toHaveLength(MAX_CUSTOM_SHORTCUTS);
    expect(sanitized[0]?.label).toBe("Kısayol 0");
    expect(sanitized.filter((item) => item.href === "/focus")).toHaveLength(1);

    const serialized = serializeShortcutPreferences(sanitized);
    expect(serialized.version).toBe(1);
    expect(parseShortcutPreferences({}, "student")).toEqual([]);
    expect(parseShortcutPreferences(serialized, "student")).toEqual(sanitized);
  });
});
