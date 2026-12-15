import { NextResponse } from "next/server";
import { z } from "zod";

import {
  computeFamilyLinkExpiry,
  generateFamilyLinkCode,
  isFamilyLinkCodeValid,
  isFamilyLinkExpired,
  normalizeFamilyLinkCode,
  type ParentStudentLinkStatus,
} from "@/lib/domain/parent-student-links";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimit } from "@/lib/server/rate-limit";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type LinkRow = {
  id: string;
  student_id: string;
  parent_id: string | null;
  link_code: string;
  status: ParentStudentLinkStatus;
  expires_at: string;
  approved_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type UserSummary = {
  id: string;
  full_name: string | null;
  total_points: number | null;
  grade_level: string | null;
};

const PostBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("generate_code") }),
  z.object({ action: z.literal("request_link"), code: z.string().min(1).max(32) }),
  z.object({ action: z.literal("request_by_email"), email: z.string().email().max(160) }),
  z.object({ action: z.literal("approve"), linkId: z.string().uuid() }),
  z.object({ action: z.literal("reject"), linkId: z.string().uuid() }),
  z.object({ action: z.literal("unlink"), linkId: z.string().uuid() }),
]);

function getDb(supabase: Awaited<ReturnType<typeof createClient>>) {
  return (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
}

export async function GET() {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  if (!profile) {
    return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  }

  if (profile.role !== "student" && profile.role !== "parent") {
    return NextResponse.json({ error: "Bu özellik yalnızca öğrenci ve veliler içindir." }, { status: 403 });
  }

  const db = getDb(supabase);
  const column = profile.role === "student" ? "student_id" : "parent_id";

  const { data: rowsData, error } = await db
    .from("parent_student_links" as never)
    .select("id, student_id, parent_id, link_code, status, expires_at, approved_at, revoked_at, created_at")
    .eq(column, profile.id)
    .neq("status", "revoked")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      {
        activeCode: null,
        pendingLinks: [],
        activeLinks: [],
        migrationPending: true,
      },
      { status: 200 },
    );
  }

  const rows = (rowsData ?? []) as unknown as LinkRow[];
  const now = new Date();

  const relatedUserIds = Array.from(
    new Set(
      rows
        .map((r) => (profile.role === "student" ? r.parent_id : r.student_id))
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const userMap = new Map<string, UserSummary>();
  if (relatedUserIds.length > 0) {
    const { data: usersData } = await db
      .from("users")
      .select("id, full_name, total_points, grade_level")
      .in("id", relatedUserIds);
    for (const u of (usersData ?? []) as UserSummary[]) {
      userMap.set(u.id, u);
    }
  }

  const activeCodeRow =
    profile.role === "student"
      ? rows.find((r) => r.status === "code_generated" && !isFamilyLinkExpired(r.expires_at, now)) ?? null
      : null;

  const pendingLinks = rows
    .filter((r) => r.status === "pending_student_approval")
    .map((r) => {
      const counterpartId = profile.role === "student" ? r.parent_id : r.student_id;
      const counterpart = counterpartId ? userMap.get(counterpartId) : undefined;
      return {
        id: r.id,
        linkCode: r.link_code,
        createdAt: r.created_at,
        counterpartName: counterpart?.full_name || (profile.role === "student" ? "Veli" : "Öğrenci"),
        counterpartGradeLevel: counterpart?.grade_level ?? null,
        counterpartPoints: counterpart?.total_points ?? 0,
      };
    });

  const activeLinks = rows
    .filter((r) => r.status === "active")
    .map((r) => {
      const counterpartId = profile.role === "student" ? r.parent_id : r.student_id;
      const counterpart = counterpartId ? userMap.get(counterpartId) : undefined;
      return {
        id: r.id,
        approvedAt: r.approved_at,
        counterpartId: counterpartId ?? "",
        counterpartName: counterpart?.full_name || (profile.role === "student" ? "Veli" : "Öğrenci"),
        counterpartGradeLevel: counterpart?.grade_level ?? null,
        counterpartPoints: counterpart?.total_points ?? 0,
      };
    });

  return NextResponse.json({
    activeCode: activeCodeRow
      ? {
          id: activeCodeRow.id,
          code: activeCodeRow.link_code,
          expiresAt: activeCodeRow.expires_at,
        }
      : null,
    pendingLinks,
    activeLinks,
    migrationPending: false,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  if (!profile) {
    return NextResponse.json({ error: "Oturum açmanız gerekiyor." }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek gövdesi." }, { status: 400 });
  }

  const parsed = PostBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz işlem parametreleri." }, { status: 400 });
  }

  const db = getDb(supabase);
  const body = parsed.data;

  if (body.action === "generate_code") {
    if (profile.role !== "student") {
      return NextResponse.json({ error: "Davet kodu yalnızca öğrenci hesabından üretilebilir." }, { status: 403 });
    }

    // Revoke any previous unused generated codes for this student
    await db
      .from("parent_student_links" as never)
      .update({ status: "revoked", revoked_at: new Date().toISOString() } as never)
      .eq("student_id", profile.id)
      .eq("status", "code_generated");

    const code = generateFamilyLinkCode();
    const expiresAt = computeFamilyLinkExpiry();

    const { data: inserted, error } = await db
      .from("parent_student_links" as never)
      .insert({
        student_id: profile.id,
        link_code: code,
        status: "code_generated",
        expires_at: expiresAt,
      } as never)
      .select("id, link_code, expires_at")
      .single();

    if (error || !inserted) {
      return NextResponse.json(
        { error: "Bağlantı kodu oluşturulamadı. Lütfen daha sonra tekrar deneyin." },
        { status: 500 },
      );
    }

    const row = inserted as unknown as { id: string; link_code: string; expires_at: string };
    return NextResponse.json({
      activeCode: {
        id: row.id,
        code: row.link_code,
        expiresAt: row.expires_at,
      },
    });
  }

  if (body.action === "request_link") {
    if (profile.role !== "parent") {
      return NextResponse.json({ error: "Kod ile bağlanma yalnızca veli hesabından yapılabilir." }, { status: 403 });
    }

    // Brute-force protection: max 5 attempts per 5 minutes per parent
    const rate = checkRateLimit(`family-link:${profile.id}`, 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Çok fazla hatalı deneme. Lütfen ${rate.retryAfterSeconds} saniye sonra tekrar deneyin.` },
        { status: 429 },
      );
    }

    const normalized = normalizeFamilyLinkCode(body.code);
    if (!isFamilyLinkCodeValid(normalized)) {
      return NextResponse.json({ error: "Lütfen 6 haneli geçerli bir davet kodu girin." }, { status: 400 });
    }

    const { data: matchData } = await db
      .from("parent_student_links" as never)
      .select("id, student_id, parent_id, link_code, status, expires_at")
      .eq("link_code", normalized)
      .eq("status", "code_generated")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const match = matchData as unknown as LinkRow | null;
    if (!match || isFamilyLinkExpired(match.expires_at)) {
      return NextResponse.json({ error: "Davet kodu geçersiz veya süresi dolmuş." }, { status: 404 });
    }

    if (match.student_id === profile.id) {
      return NextResponse.json({ error: "Kendi hesabınıza bağlanamazsınız." }, { status: 400 });
    }

    const { error: updateErr } = await db
      .from("parent_student_links" as never)
      .update({
        parent_id: profile.id,
        status: "pending_student_approval",
      } as never)
      .eq("id", match.id)
      .eq("status", "code_generated");

    if (updateErr) {
      return NextResponse.json({ error: "Bağlantı isteği gönderilemedi." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: "Bağlantı isteği öğrenciye gönderildi. Öğrenci onayladığında aktifleşecek.",
    });
  }

  if (body.action === "request_by_email") {
    if (profile.role !== "parent") {
      return NextResponse.json({ error: "Bağlantı isteği yalnızca veli hesabından gönderilebilir." }, { status: 403 });
    }

    const rate = checkRateLimit(`family-link:${profile.id}`, 5, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Çok fazla deneme. Lütfen ${rate.retryAfterSeconds} saniye sonra tekrar deneyin.` },
        { status: 429 },
      );
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const { data: studentUser } = await db
      .from("users")
      .select("id, role")
      .eq("email", normalizedEmail)
      .eq("role", "student")
      .maybeSingle();

    if (!studentUser || studentUser.id === profile.id) {
      return NextResponse.json(
        { error: "Bu e-posta adresine kayıtlı öğrenci hesabı bulunamadı." },
        { status: 404 },
      );
    }

    const { data: existing } = await db
      .from("parent_student_links" as never)
      .select("id, status")
      .eq("student_id", studentUser.id)
      .eq("parent_id", profile.id)
      .in("status", ["pending_student_approval", "active"])
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Bu öğrenci ile zaten bekleyen veya aktif bir bağlantınız var." },
        { status: 409 },
      );
    }

    const { error: insertErr } = await db
      .from("parent_student_links" as never)
      .insert({
        student_id: studentUser.id,
        parent_id: profile.id,
        link_code: generateFamilyLinkCode(),
        status: "pending_student_approval",
        expires_at: computeFamilyLinkExpiry(),
      } as never);

    if (insertErr) {
      return NextResponse.json({ error: "Bağlantı isteği gönderilemedi." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: "Bağlantı isteği öğrenciye gönderildi. Öğrenci onayladığında aktifleşecek.",
    });
  }

  if (body.action === "approve" || body.action === "reject") {
    if (profile.role !== "student") {
      return NextResponse.json({ error: "Yalnızca öğrenci onay/ret işlemi yapabilir." }, { status: 403 });
    }

    const nextStatus: ParentStudentLinkStatus = body.action === "approve" ? "active" : "revoked";
    const nowIso = new Date().toISOString();

    const { data: updated, error: updateErr } = await db
      .from("parent_student_links" as never)
      .update(
        (body.action === "approve"
          ? { status: nextStatus, approved_at: nowIso }
          : { status: nextStatus, revoked_at: nowIso }) as never,
      )
      .eq("id", body.linkId)
      .eq("student_id", profile.id)
      .eq("status", "pending_student_approval")
      .select("id")
      .maybeSingle();

    if (updateErr || !updated) {
      return NextResponse.json({ error: "Onay bekleyen bağlantı bulunamadı." }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      message: body.action === "approve" ? "Veli bağlantısı onaylandı!" : "Bağlantı isteği reddedildi.",
    });
  }

  // action === "unlink" (parent only)
  if (profile.role !== "parent") {
    return NextResponse.json({ error: "Bağlantıyı yalnızca veli sonlandırabilir." }, { status: 403 });
  }

  const { data: unlinked, error: unlinkErr } = await db
    .from("parent_student_links" as never)
    .update({ status: "revoked", revoked_at: new Date().toISOString() } as never)
    .eq("id", body.linkId)
    .eq("parent_id", profile.id)
    .neq("status", "revoked")
    .select("id")
    .maybeSingle();

  if (unlinkErr || !unlinked) {
    return NextResponse.json({ error: "Aktif bağlantı bulunamadı." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    message: "Veli–öğrenci bağlantısı sonlandırıldı.",
  });
}
