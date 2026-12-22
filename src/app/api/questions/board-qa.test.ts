import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/domain/profiles", () => ({
  getCurrentProfile: vi.fn(),
  getUserInterestAreaIds: vi.fn(),
}));

vi.mock("@/lib/domain/questions", () => ({
  createQuestion: vi.fn(),
  getMatchedQuestions: vi.fn(),
}));

vi.mock("@/lib/domain/moderation", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...(actual as object),
    assertModeratedTextAsync: vi.fn(async (text: string) => text),
  };
});

vi.mock("@/lib/server/rate-limit", () => ({
  checkRateLimitAsync: vi.fn(async () => ({ allowed: true, retryAfterSeconds: 0 })),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => null),
}));

import { POST as claimPost } from "@/app/api/questions/claim/route";
import { POST as followupPost } from "@/app/api/questions/followup/route";
import { POST as questionsPost } from "@/app/api/questions/route";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createQuestion } from "@/lib/domain/questions";
import { createClient } from "@/lib/supabase/server";

describe("Akıllı Tahta Q&A, SLA Claim & Follow-up APIs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("POST /api/questions rejects questions missing gradeLevel, areaId, or topic", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000301",
      role: "student",
    } as never);
    vi.mocked(createClient).mockResolvedValue({} as never);

    const response = await questionsPost(
      new Request("http://localhost/api/questions", {
        method: "POST",
        body: JSON.stringify({
          areaId: 1,
          gradeLevel: "",
          topic: "",
          title: "Soru başlığı",
          description: "Çözemediğim soru açıklaması",
        }),
      }),
    );

    expect(response.status).toBe(400);
    expect(createQuestion).not.toHaveBeenCalled();
  });

  it("POST /api/questions creates a tagged question when gradeLevel, areaId, and topic are provided", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000301",
      role: "student",
    } as never);
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: { id: 1, area_name: "AYT Matematik" },
              error: null,
            })),
          })),
        })),
      })),
    } as never);
    vi.mocked(createQuestion).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000501",
    } as never);

    const response = await questionsPost(
      new Request("http://localhost/api/questions", {
        method: "POST",
        body: JSON.stringify({
          areaId: 1,
          gradeLevel: "12. Sınıf (YKS)",
          topic: "İkinci Dereceden Eşitsizlikler",
          title: "İşaret tablosu sorusu",
          description: "Çift katlı kökte işaret değişir mi?",
        }),
      }),
    );

    expect(response.status).toBe(201);
    expect(createQuestion).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        gradeLevel: "12. Sınıf (YKS)",
        subject: "AYT Matematik",
        topic: "İkinci Dereceden Eşitsizlikler",
      }),
    );
  });

  it("POST /api/questions/claim rejects non-verified teachers and returns 409 on active lock", async () => {
    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000101",
      role: "teacher",
      is_verified: false,
    } as never);
    vi.mocked(createClient).mockResolvedValue({} as never);

    const unverifiedRes = await claimPost(
      new Request("http://localhost/api/questions/claim", {
        method: "POST",
        body: JSON.stringify({ questionId: "00000000-0000-4000-8000-000000000501" }),
      }),
    );
    expect(unverifiedRes.status).toBe(403);

    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: "00000000-0000-4000-8000-000000000101",
      role: "teacher",
      is_verified: true,
    } as never);
    vi.mocked(createClient).mockResolvedValue({
      rpc: vi.fn(async () => ({
        data: null,
        error: { message: "Bu soru şu anda başka bir öğretmen tarafından çözülüyor." },
      })),
    } as never);

    const lockedRes = await claimPost(
      new Request("http://localhost/api/questions/claim", {
        method: "POST",
        body: JSON.stringify({ questionId: "00000000-0000-4000-8000-000000000501" }),
      }),
    );
    expect(lockedRes.status).toBe(409);
  });

  it("POST /api/questions/followup allows student follow-up after answer and teacher reply", async () => {
    const qId = "00000000-0000-4000-8000-000000000501";
    const studentId = "00000000-0000-4000-8000-000000000301";
    const teacherId = "00000000-0000-4000-8000-000000000101";

    vi.mocked(getCurrentProfile).mockResolvedValue({
      id: studentId,
      role: "student",
      is_verified: false,
    } as never);

    const updateEqMock = vi.fn(async () => ({ error: null }));
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn((table: string) => {
        if (table === "questions") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: qId,
                    author_id: studentId,
                    claimed_by: teacherId,
                    is_resolved: true,
                    title: "Eşitsizlik",
                    answers: [{ teacher_id: teacherId }],
                  },
                  error: null,
                }),
              }),
            }),
            update: () => ({ eq: updateEqMock }),
          };
        }
        return {
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "f1" }, error: null }),
            }),
          }),
        };
      }),
    } as never);

    const res = await followupPost(
      new Request("http://localhost/api/questions/followup", {
        method: "POST",
        body: JSON.stringify({ questionId: qId, message: "Hocam 2. adımı tekrar anlatır mısınız?" }),
      }),
    );

    expect(res.status).toBe(201);
    expect(updateEqMock).toHaveBeenCalled();
  });
});
