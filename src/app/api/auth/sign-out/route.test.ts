import { cookies } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/auth/sign-out/route";
import { createAuthActionClient } from "@/lib/supabase/server";

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createAuthActionClient: vi.fn(),
}));

describe("POST /api/auth/sign-out", () => {
  const signOut = vi.fn();
  const cookieSet = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    signOut.mockResolvedValue({ error: null });
    vi.mocked(createAuthActionClient).mockResolvedValue({
      auth: { signOut },
    } as never);
    vi.mocked(cookies).mockResolvedValue({
      getAll: () => [
        { name: "sb-proj-auth-token.0", value: "abc" },
        { name: "sb-proj-auth-token.1", value: "def" },
        { name: "zigo_locale", value: "tr" },
      ],
      set: cookieSet,
    } as never);
  });

  it("signs out locally and expires every Supabase auth cookie chunk", async () => {
    const response = await POST();
    expect(response.status).toBe(200);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });

    expect(cookieSet).toHaveBeenCalledTimes(2);
    expect(cookieSet).toHaveBeenNthCalledWith(
      1,
      "sb-proj-auth-token.0",
      "",
      expect.objectContaining({ maxAge: 0, path: "/" }),
    );
    expect(cookieSet).toHaveBeenNthCalledWith(
      2,
      "sb-proj-auth-token.1",
      "",
      expect.objectContaining({ maxAge: 0, path: "/" }),
    );
  });

  it("returns 400 if Supabase signOut returns an error", async () => {
    signOut.mockResolvedValue({ error: { message: "Sign out failed" } });
    const response = await POST();
    expect(response.status).toBe(400);
    expect(cookieSet).not.toHaveBeenCalled();
  });
});
