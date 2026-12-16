import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetCurrentProfile = vi.fn();

vi.mock("@/lib/domain/profiles", () => ({
  getCurrentProfile: (...args: unknown[]) => mockGetCurrentProfile(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  hasServiceRoleEnv: () => false,
  createAdminClient: () => null,
}));

const mockEq = vi.fn().mockResolvedValue({ error: null });
const mockUpdate = vi.fn(() => ({ eq: mockEq }));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => ({ update: mockUpdate }),
  }),
}));

function istanbulDateString(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

describe("POST /api/streak/track", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { POST } = await import("./route");
    const res = await POST();
    expect(res.status).toBe(401);
  });

  it("does not double-increment if already active today", async () => {
    mockGetCurrentProfile.mockResolvedValue({
      id: "u1",
      streak_days: 5,
      last_active_date: istanbulDateString(0),
      total_points: 100,
    });
    const { POST } = await import("./route");
    const res = await POST();
    const json = (await res.json()) as { streak: number; streakIncreased: boolean; pointsAwarded: number };
    expect(res.status).toBe(200);
    expect(json.streak).toBe(5);
    expect(json.streakIncreased).toBe(false);
    expect(json.pointsAwarded).toBe(0);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it("increments streak when last active was yesterday", async () => {
    mockGetCurrentProfile.mockResolvedValue({
      id: "u1",
      streak_days: 3,
      last_active_date: istanbulDateString(-1),
      total_points: 50,
    });
    const { POST } = await import("./route");
    const res = await POST();
    const json = (await res.json()) as { streak: number; streakIncreased: boolean; pointsAwarded: number };
    expect(res.status).toBe(200);
    expect(json.streak).toBe(4);
    expect(json.streakIncreased).toBe(true);
    expect(json.pointsAwarded).toBe(10);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        streak_days: 4,
        total_points: 60,
      }),
    );
  });

  it("resets streak to 1 when a day was missed", async () => {
    mockGetCurrentProfile.mockResolvedValue({
      id: "u1",
      streak_days: 7,
      last_active_date: istanbulDateString(-3),
      total_points: 120,
    });
    const { POST } = await import("./route");
    const res = await POST();
    const json = (await res.json()) as { streak: number; streakIncreased: boolean };
    expect(res.status).toBe(200);
    expect(json.streak).toBe(1);
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        streak_days: 1,
        total_points: 130,
      }),
    );
  });
});
