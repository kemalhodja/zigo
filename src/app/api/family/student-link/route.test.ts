import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetCurrentProfile = vi.fn();
const mockCheckRateLimit = vi.fn();

vi.mock("@/lib/domain/profiles", () => ({
  getCurrentProfile: (...args: unknown[]) => mockGetCurrentProfile(...args),
}));

vi.mock("@/lib/server/rate-limit", () => ({
  checkRateLimit: (...args: unknown[]) => mockCheckRateLimit(...args),
  checkRateLimitAsync: async (...args: unknown[]) => mockCheckRateLimit(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  hasServiceRoleEnv: () => false,
  createAdminClient: () => null,
}));

const mockMaybeSingle = vi.fn();
const mockQueryChain = {
  select: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  neq: vi.fn().mockReturnThis(),
  ilike: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  maybeSingle: mockMaybeSingle,
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: () => mockQueryChain,
  }),
}));

describe("POST /api/family/student-link", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockReturnValue({ allowed: true, retryAfterSeconds: 0 });
  });

  it("rejects unauthenticated requests with 401", async () => {
    mockGetCurrentProfile.mockResolvedValue(null);
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/family/student-link", {
      method: "POST",
      body: JSON.stringify({ action: "send_request", identifier: "ogrenci@zigo.com.tr" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("forbids student from unlinking or rejecting a parent connection (403)", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "student-1", role: "student" });
    const { POST } = await import("./route");
    for (const action of ["unlink", "reject"] as const) {
      const req = new Request("http://localhost/api/family/student-link", {
        method: "POST",
        body: JSON.stringify({
          action,
          linkId: "123e4567-e89b-12d3-a456-426614174000",
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(403);
    }
  });

  it("allows parent to unlink an active student connection (200)", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "parent-1", role: "parent" });
    mockMaybeSingle.mockResolvedValue({
      data: { id: "123e4567-e89b-12d3-a456-426614174000" },
      error: null,
    });
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/family/student-link", {
      method: "POST",
      body: JSON.stringify({
        action: "unlink",
        linkId: "123e4567-e89b-12d3-a456-426614174000",
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
  });

  it("enforces rate limiting on parent/student link requests (429)", async () => {
    mockGetCurrentProfile.mockResolvedValue({ id: "student-1", role: "student" });
    mockCheckRateLimit.mockReturnValue({ allowed: false, retryAfterSeconds: 90 });
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/family/student-link", {
      method: "POST",
      body: JSON.stringify({ action: "send_request", identifier: "veli@zigo.com.tr" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(429);
  });
});
