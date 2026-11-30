import { beforeEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "@/app/api/profile/shortcuts/route";
import { isCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createClient } from "@/lib/supabase/server";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/domain/profiles", () => ({
  getCurrentProfile: vi.fn(),
}));

vi.mock("@/lib/domain/admin", () => ({
  isCurrentUserPlatformAdmin: vi.fn(),
}));

vi.mock("@/lib/server/rate-limit", () => ({
  checkRateLimitAsync: vi.fn(),
}));

function makePutRequest(body: unknown) {
  return new Request("http://localhost/api/profile/shortcuts", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/profile/shortcuts", () => {
  const rpc = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: "user-1",
      role: "student",
      shortcut_preferences: {
        version: 1,
        items: [
          {
            id: "focus",
            href: "/focus",
            label: "Odak",
            icon: "clock",
            color: "violet",
          },
        ],
      },
    } as never);
    vi.mocked(isCurrentUserPlatformAdmin).mockResolvedValue(false);
    vi.mocked(checkRateLimitAsync).mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
    rpc.mockResolvedValue({ error: null });
    vi.mocked(createClient).mockResolvedValue({ rpc } as never);
  });

  it("rejects unauthenticated GET and PUT with 401", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue(null);

    const getRes = await GET();
    const putRes = await PUT(makePutRequest({ items: [] }));

    expect(getRes.status).toBe(401);
    expect(putRes.status).toBe(401);
  });

  it("returns persisted shortcuts on GET", async () => {
    const res = await GET();
    const json = (await res.json()) as { data?: { items?: Array<{ href: string }> } };

    expect(res.status).toBe(200);
    expect(json.data?.items).toHaveLength(1);
    expect(json.data?.items?.[0]?.href).toBe("/focus");
  });

  it("rejects disallowed cross-role paths on PUT", async () => {
    const res = await PUT(
      makePutRequest({
        items: [
          {
            id: "live",
            href: "/teacher/live",
            label: "Canlı Quiz",
            icon: "radio",
            color: "rose",
          },
        ],
      }),
    );

    expect(res.status).toBe(403);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("enforces rate limit on PUT", async () => {
    vi.mocked(checkRateLimitAsync).mockResolvedValue({ allowed: false, retryAfterSeconds: 15 });

    const res = await PUT(makePutRequest({ items: [] }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("15");
  });

  it("saves valid shortcuts via update_user_shortcut_preferences RPC", async () => {
    const res = await PUT(
      makePutRequest({
        items: [
          {
            id: "yks-calc",
            href: "/yks-puan-hesaplama",
            label: "YKS Puanım",
            icon: "calculator",
            color: "crystal",
          },
        ],
      }),
    );
    const json = (await res.json()) as {
      storage?: string;
      data?: { items?: Array<{ label: string }> };
    };

    expect(res.status).toBe(200);
    expect(json.storage).toBe("synced");
    expect(json.data?.items?.[0]?.label).toBe("YKS Puanım");
    expect(rpc).toHaveBeenCalledWith("update_user_shortcut_preferences", {
      next_preferences: {
        version: 1,
        items: [
          {
            id: "yks-calc",
            href: "/yks-puan-hesaplama",
            label: "YKS Puanım",
            icon: "calculator",
            color: "crystal",
          },
        ],
      },
    });
  });

  it("falls back to local_only without 500 when RPC is missing in schema", async () => {
    rpc.mockResolvedValue({
      error: { code: "PGRST202", message: "Could not find function update_user_shortcut_preferences" },
    });

    const res = await PUT(makePutRequest({ items: [] }));
    const json = (await res.json()) as { storage?: string };

    expect(res.status).toBe(200);
    expect(json.storage).toBe("local_only");
  });
});
