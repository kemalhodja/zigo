import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";

export const verifyTeacherSchema = z.object({
  teacherId: z.string().uuid(),
  verified: z.boolean(),
});

export const verifyUserSchema = z.object({
  userId: z.string().uuid(),
  verified: z.boolean(),
});

export const updateUserStatusSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["active", "suspended", "limited", "closed"]),
});

export const adminUpdateSubscriptionTierSchema = z.object({
  userId: z.string().uuid(),
  tier: z.enum(["free", "zigo_plus"]),
});

export const sendUserMessageSchema = z.object({
  userId: z.string().uuid(),
  title: z.string().min(1).max(255),
  body: z.string().min(1),
});

export const updateRedemptionStatusSchema = z.object({
  redemptionId: z.string().uuid(),
  status: z.enum(["pending_parent_approval", "approved", "fulfilled", "cancelled"]),
});

export const updateProductStockSchema = z.object({
  productId: z.string().uuid(),
  stockCount: z.coerce.number().int().min(0),
});

export const setTeacherAreasSchema = z.object({
  teacherId: z.string().uuid(),
  areaIds: z.array(z.coerce.number().int().positive()).min(1).max(20),
});

export const reviewStudentDocumentSchema = z.object({
  studentId: z.string().uuid(),
  status: z.enum(["approved", "rejected"]),
});

export type UserFeedbackQueueItem = {
  id: string;
  user_id: string;
  category: "request" | "complaint";
  subject: string;
  content: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  admin_note: string | null;
  created_at: string;
  user: { full_name: string; email: string } | null;
};

export async function isCurrentUserPlatformAdmin(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.rpc("current_user_is_platform_admin");

  if (error) throw error;
  return data;
}

/**
 * Non-throwing check for platform admin status. Safe to call in public/mixed
 * routes and unit tests with partial Supabase mocks.
 */
export async function tryIsCurrentUserPlatformAdmin(
  supabase: SupabaseClient<Database>,
): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc("current_user_is_platform_admin");
    return !error && Boolean(data);
  } catch {
    return false;
  }
}

export async function isUserPlatformAdmin(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<boolean> {
  try {
    const db = createAdminClient() ?? supabase;
    const { data, error } = await db
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    return !error && Boolean(data?.user_id);
  } catch {
    return false;
  }
}

export async function getTeacherVerificationQueue(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("role", "teacher")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getUserVerificationQueue(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getAdminStoreProducts(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("store_products")
    .select("id, name, category, price_points, description, image_url, stock_count, is_active, created_at, requires_parent_approval")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function getAdminStoreRedemptions(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("store_redemptions")
    .select(
      `
      *,
      product:product_id (
        name,
        category,
        price_points
      ),
      user:user_id (
        full_name,
        email
      ),
      child:child_profile_id (
        display_name,
        age_group,
        parent:parent_id (
          full_name,
          email
        )
      )
    `,
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export async function verifyTeacher(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof verifyTeacherSchema>,
) {
  const parsed = verifyTeacherSchema.parse(input);

  const { data, error } = await supabase.rpc("verify_teacher", {
    target_teacher_id: parsed.teacherId,
    verified: parsed.verified,
  });

  if (error) throw error;
  return data;
}

export async function verifyUser(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof verifyUserSchema>,
) {
  const parsed = verifyUserSchema.parse(input);

  const { data, error } = await supabase.rpc("verify_user", {
    target_user_id: parsed.userId,
    verified: parsed.verified,
  });

  if (error) throw error;
  return data;
}

export async function adminUpdateUserStatus(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof updateUserStatusSchema>,
) {
  const parsed = updateUserStatusSchema.parse(input);

  const { error } = await supabase.rpc("admin_update_user_status", {
    target_user_id: parsed.userId,
    new_status: parsed.status,
  });

  if (error) throw error;
}

export async function adminUpdateSubscriptionTier(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof adminUpdateSubscriptionTierSchema>,
) {
  const parsed = adminUpdateSubscriptionTierSchema.parse(input);

  const isAdmin = await isCurrentUserPlatformAdmin(supabase);
  if (!isAdmin) {
    throw new Error("Platform admin access is required.");
  }

  if (parsed.tier === "free" && (await isUserPlatformAdmin(supabase, parsed.userId))) {
    throw new Error("Platform admin hesaplarının sınırsız Zigo Plus aboneliği kaldırılamaz.");
  }

  const { error } = await supabase.rpc("set_user_subscription_tier", {
    p_user_id: parsed.userId,
    p_tier: parsed.tier,
  });

  if (error) throw error;

  // Garantili fallback: users.is_premium ve (düşürmede) Play kayıtlarını güncelle
  try {
    const adminDb = createAdminClient() ?? supabase;
    await (adminDb.from("users") as unknown as {
      update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<unknown> };
    })
      .update({ is_premium: parsed.tier === "zigo_plus" })
      .eq("id", parsed.userId);

    if (parsed.tier === "free") {
      await (adminDb.from("google_play_purchases") as unknown as {
        update: (data: Record<string, unknown>) => { eq: (col: string, val: string) => Promise<unknown> };
      })
        .update({ expiry_time: new Date().toISOString() })
        .eq("user_id", parsed.userId);
    }
  } catch {
    // Non-critical
  }
}

export async function adminSendUserMessage(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof sendUserMessageSchema>,
) {
  const parsed = sendUserMessageSchema.parse(input);

  const { error } = await supabase.rpc("admin_send_user_message", {
    target_user_id: parsed.userId,
    msg_title: parsed.title,
    msg_body: parsed.body,
  });

  if (error) throw error;
}

export async function searchUsers(
  supabase: SupabaseClient<Database>,
  query: string
) {
  const safeQuery = query.replace(/[,()\\]/g, " ").trim().slice(0, 80);
  if (!safeQuery) return [];

  const { data, error } = await supabase
    .from("users")
    .select("*")
    .or(`full_name.ilike.%${safeQuery}%,email.ilike.%${safeQuery}%`)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw error;
  return data;
}

export async function setTeacherAreas(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof setTeacherAreasSchema>,
) {
  const parsed = setTeacherAreasSchema.parse(input);
  const uniqueAreaIds = [...new Set(parsed.areaIds)];
  const { error } = await supabase.rpc("admin_set_teacher_areas", {
    target_teacher_id: parsed.teacherId,
    area_ids: uniqueAreaIds,
  });

  if (error) throw error;
}

export async function update(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof updateRedemptionStatusSchema>,
) {
  const parsed = updateRedemptionStatusSchema.parse(input);

  const { data, error } = await supabase.rpc("update_store_redemption_status", {
    target_redemption_id: parsed.redemptionId,
    next_status: parsed.status as "approved" | "cancelled" | "pending_parent_approval" | "fulfilled",
  });

  if (error) throw error;
  return data;
}

export async function updateStoreProductStock(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof updateProductStockSchema>,
) {
  const parsed = updateProductStockSchema.parse(input);

  const { data, error } = await supabase.rpc("update_store_product_stock", {
    target_product_id: parsed.productId,
    next_stock_count: parsed.stockCount,
  });

  if (error) throw error;
  return data;
}

export async function getStudentDocumentQueue(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("role", "student")
    .eq("student_document_status", "pending")
    .not("student_document_url", "is", null)
    .order("student_document_submitted_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function getUserFeedbackQueue(supabase: SupabaseClient<Database>) {
  const fromTable = supabase.from as unknown as (table: string) => unknown;
  const feedbackTable = fromTable("user_feedback") as {
    select: (columns: string) => {
      eq: (column: string, value: string) => {
        order: (column: string, options: { ascending: boolean }) => {
          limit: (count: number) => Promise<{ data: unknown[] | null; error: Error | null }>;
        };
      };
    };
  };

  const { data, error } = await feedbackTable
    .select("id, user_id, category, subject, content, status, admin_note, created_at, user:users!user_feedback_user_id_fkey(full_name, email)")
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(100);

  // Tablo henüz migrate edilmemişse sessizce boş dizi döndür
  if (error) {
    console.warn("[getUserFeedbackQueue] user_feedback tablosu mevcut değil veya erişilemiyor:", error.message);
    return [] as UserFeedbackQueueItem[];
  }
  return (data ?? []) as UserFeedbackQueueItem[];
}

export async function reviewStudentDocument(
  supabase: SupabaseClient<Database>,
  input: z.infer<typeof reviewStudentDocumentSchema>,
) {
  const parsed = reviewStudentDocumentSchema.parse(input);

  const { data, error } = await supabase.rpc("review_student_document", {
    target_student_id: parsed.studentId,
    next_status: parsed.status as "pending" | "approved" | "rejected",
  });

  if (error) throw error;
  return data;
}

export async function updateStoreRedemptionStatus(
  supabase: SupabaseClient<Database>,
  input: { redemptionId: string; status: string },
) {
  const { data, error } = await supabase
    .from("store_redemptions")
    .update({ status: input.status as Database["public"]["Enums"]["store_redemption_status"] })
    .eq("id", input.redemptionId)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function getRiskyUsersQueue(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .gt("social_safety_strike_count", 0)
    .order("social_safety_strike_count", { ascending: false });

  if (error) throw error;
  return data ?? [];
}
