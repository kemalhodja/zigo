import { NextResponse } from "next/server";
import { z } from "zod";

import {
  computeFamilyLinkExpiry,
  isEmailIdentifier,
  normalizeLinkIdentifier,
  type ParentStudentLinkStatus,
} from "@/lib/domain/parent-student-links";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type LinkRow = {
  id: string;
  student_id: string;
  parent_id: string | null;
  status: ParentStudentLinkStatus;
  expires_at: string;
  approved_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

type UserSummary = {
  id: string;
  email?: string;
  full_name: string | null;
  total_points: number | null;
  grade_level: string | null;
};

const PostBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send_request"), identifier: z.string().min(2).max(160) }),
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
    .select("id, student_id, parent_id, status, expires_at, approved_at, revoked_at, created_at")
    .eq(column, profile.id)
    .neq("status", "revoked")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json(
      {
        incomingRequests: [],
        outgoingRequests: [],
        activeLinks: [],
        migrationPending: true,
      },
      { status: 200 },
    );
  }

  const rows = (rowsData ?? []) as unknown as LinkRow[];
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

  const incomingStatus: ParentStudentLinkStatus =
    profile.role === "student" ? "pending_student_approval" : "pending_parent_approval";
  const outgoingStatus: ParentStudentLinkStatus =
    profile.role === "student" ? "pending_parent_approval" : "pending_student_approval";

  const mapPending = (r: LinkRow) => {
    const counterpartId = profile.role === "student" ? r.parent_id : r.student_id;
    const counterpart = counterpartId ? userMap.get(counterpartId) : undefined;
    return {
      id: r.id,
      createdAt: r.created_at,
      counterpartName: counterpart?.full_name || (profile.role === "student" ? "Veli" : "Öğrenci"),
      counterpartGradeLevel: counterpart?.grade_level ?? null,
      counterpartPoints: counterpart?.total_points ?? 0,
    };
  };

  const incomingRequests = rows.filter((r) => r.status === incomingStatus).map(mapPending);
  const outgoingRequests = rows.filter((r) => r.status === outgoingStatus).map(mapPending);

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
    incomingRequests,
    outgoingRequests,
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

  if (profile.role !== "student" && profile.role !== "parent") {
    return NextResponse.json({ error: "Bu özellik yalnızca öğrenci ve veliler içindir." }, { status: 403 });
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

  if (body.action === "send_request") {
    const rate = await checkRateLimitAsync(`family-link:${profile.id}`, 8, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Çok fazla deneme. Lütfen ${rate.retryAfterSeconds} saniye sonra tekrar deneyin.` },
        { status: 429 },
      );
    }

    const cleaned = normalizeLinkIdentifier(body.identifier);
    const targetRole = profile.role === "parent" ? "student" : "parent";
    const targetLabel = targetRole === "student" ? "öğrenci" : "veli";

    let targetUser: { id: string; full_name: string | null } | null = null;
    if (isEmailIdentifier(cleaned)) {
      const { data } = await db
        .from("users")
        .select("id, full_name")
        .eq("email", cleaned.toLowerCase())
        .eq("role", targetRole)
        .maybeSingle();
      targetUser = data;
    } else {
      const { data: matches } = await db
        .from("users")
        .select("id, full_name")
        .ilike("full_name", cleaned)
        .eq("role", targetRole)
        .limit(2);
      if (matches && matches.length === 1) {
        targetUser = matches[0];
      } else if (matches && matches.length > 1) {
        return NextResponse.json(
          { error: `Bu isimde birden fazla ${targetLabel} bulundu. Lütfen e-posta adresi ile deneyin.` },
          { status: 409 },
        );
      }
    }

    if (!targetUser || targetUser.id === profile.id) {
      return NextResponse.json(
        { error: `Bu bilgiyle kayıtlı bir ${targetLabel} hesabı bulunamadı.` },
        { status: 404 },
      );
    }

    const studentId = profile.role === "student" ? profile.id : targetUser.id;
    const parentId = profile.role === "parent" ? profile.id : targetUser.id;
    const nextStatus: ParentStudentLinkStatus =
      profile.role === "parent" ? "pending_student_approval" : "pending_parent_approval";

    const { data: existing } = await db
      .from("parent_student_links" as never)
      .select("id, status")
      .eq("student_id", studentId)
      .eq("parent_id", parentId)
      .in("status", ["pending_student_approval", "pending_parent_approval", "active"])
      .maybeSingle();

    if (existing) {
      return NextResponse.json(
        { error: "Bu hesapla zaten bekleyen veya aktif bir bağlantınız var." },
        { status: 409 },
      );
    }

    const { error: insertErr } = await db
      .from("parent_student_links" as never)
      .insert({
        student_id: studentId,
        parent_id: parentId,
        requested_by: profile.role,
        link_code: "",
        status: nextStatus,
        expires_at: computeFamilyLinkExpiry(),
      } as never);

    if (insertErr) {
      return NextResponse.json({ error: "Bağlantı isteği gönderilemedi." }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      message: `${targetUser.full_name || targetLabel} hesabına bağlantı isteği gönderildi!`,
    });
  }

  if (body.action === "approve") {
    const ownerColumn = profile.role === "student" ? "student_id" : "parent_id";
    const expectedStatus: ParentStudentLinkStatus =
      profile.role === "student" ? "pending_student_approval" : "pending_parent_approval";

    const { data: updated, error: updateErr } = await db
      .from("parent_student_links" as never)
      .update({ status: "active", approved_at: new Date().toISOString() } as never)
      .eq("id", body.linkId)
      .eq(ownerColumn, profile.id)
      .eq("status", expectedStatus)
      .select("id")
      .maybeSingle();

    if (updateErr || !updated) {
      return NextResponse.json({ error: "Onay bekleyen bağlantı isteği bulunamadı." }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      message: "Veli–öğrenci bağlantısı onaylandı!",
    });
  }

  // reject / unlink: parent only (student cannot cancel or unlink)
  if (profile.role !== "parent") {
    return NextResponse.json({ error: "Bağlantıyı yalnızca veli iptal edebilir veya kesebilir." }, { status: 403 });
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
    return NextResponse.json({ error: "Bağlantı bulunamadı." }, { status: 404 });
  }

  return NextResponse.json({
    ok: true,
    message: body.action === "reject" ? "Bağlantı isteği reddedildi." : "Veli–öğrenci bağlantısı sonlandırıldı.",
  });
}
