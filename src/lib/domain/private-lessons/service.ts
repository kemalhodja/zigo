import type { SupabaseClient } from "@supabase/supabase-js";

import { DomainForbiddenError } from "@/lib/domain/domain-errors";
import { displayEducationAreaName } from "@/lib/domain/education-catalog";
import { assertModeratedTextAsync } from "@/lib/domain/moderation";
import { getUserInterestAreaIds } from "@/lib/domain/profiles";
import { getUserSubscription } from "@/lib/domain/subscription";
import type { Database } from "@/lib/supabase/database.types";
import { asUntyped } from "@/lib/supabase/helpers";
import { looseFrom } from "@/lib/supabase/untyped-tables";

import type {
  CreatePrivateLessonBidInput,
  CreatePrivateLessonPostInput,
  PrivateLessonBidWithTeacher,
  PrivateLessonPostWithDetails,
} from "./schemas";
import { createPrivateLessonBidSchema, createPrivateLessonPostSchema } from "./schemas";

type LessonPostStatusRow = {
  id: string;
  area_id: number;
  status: string;
  bids_count: number;
  parent_id: string | null;
};

/**
 * Veli için özel ders ilanı oluşturur.
 * Kural: Sadece parent rolündeki ve Zigo Plus / 7 günlük Trial sahibi veliler ilan verebilir.
 */
export async function createPrivateLessonPost(
  supabase: SupabaseClient<Database>,
  parentId: string,
  rawInput: CreatePrivateLessonPostInput,
): Promise<PrivateLessonPostWithDetails> {
  const input = createPrivateLessonPostSchema.parse(rawInput);

  // 1. Rol kontrolü
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("role")
    .eq("id", parentId)
    .single();

  if (userError || !user || user.role !== "parent") {
    throw new DomainForbiddenError("Özel ders ilanı yalnızca veli hesapları tarafından oluşturulabilir.");
  }

  // 2. Abonelik kontrolü (Zigo Plus / 7 Günlük Deneme)
  const subscription = await getUserSubscription(supabase, parentId);
  if (!subscription.isPremium) {
    throw new DomainForbiddenError(
      "Özel ders ilanı oluşturmak için Zigo Plus Veli Aboneliği gereklidir. İlk 7 gün ücretsiz deneyebilirsiniz.",
    );
  }

  // 3. Çocuk profili kontrolü (varsa)
  if (input.childProfileId) {
    const { data: child, error: childError } = await supabase
      .from("child_profiles")
      .select("id")
      .eq("id", input.childProfileId)
      .eq("parent_id", parentId)
      .maybeSingle();

    if (childError || !child) {
      throw new DomainForbiddenError("Lütfen hesabınıza bağlı geçerli bir çocuk profili seçin.");
    }
  }

  // 4. Otomatik Güvenlik & Moderasyon Denetimi
  const moderatedDescription = await assertModeratedTextAsync(input.description);

  // 4.5 Haftalık aynı ders ilanı kontrolü (aynı dersten haftada en fazla 1 ilan)
  const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: recentSameAreaPosts, error: duplicateCheckError } = await asUntyped(supabase)
    .from("private_lesson_posts")
    .select("id, status")
    .eq("parent_id", parentId)
    .eq("area_id", input.areaId)
    .gte("created_at", sevenDaysAgoIso)
    .limit(5);

  if (duplicateCheckError) {
    throw new Error("Haftalık ilan limiti şu anda doğrulanamadı. Lütfen tekrar deneyin.");
  }

  const hasActiveWeeklyPost = Array.isArray(recentSameAreaPosts)
    ? recentSameAreaPosts.some((row: { status?: string }) => row.status !== "cancelled")
    : false;

  if (hasActiveWeeklyPost) {
    throw new DomainForbiddenError(
      "Aynı dersten haftada yalnızca 1 özel ders ilanı verebilirsiniz. Mevcut ilanınızla devam edebilir veya 7 gün sonra yeni ilan açabilirsiniz.",
    );
  }

  // 5. Veritabanına kayıt (Onaylı ve moderasyonu geçmiş ilan anında 'open' olarak yayına girer)
  const { data: inserted, error: insertError } = await looseFrom<PrivateLessonPostWithDetails>(
    supabase,
    "private_lesson_posts",
  )
    .insert({
      parent_id: parentId,
      child_profile_id: input.childProfileId || null,
      area_id: input.areaId,
      grade_level: input.gradeLevel,
      mode: input.mode,
      city: input.city || null,
      district: input.district || null,
      description: moderatedDescription,
      budget_try: input.budgetTry || null,
      status: "open",
    })
    .select(
      `
      *,
      area:education_areas!area_id (id, area_name),
      parent:users!parent_id (id, full_name, avatar_url),
      child_profile:child_profiles!child_profile_id (id, display_name)
    `,
    )
    .single();

  if (insertError) throw insertError;
  return inserted as PrivateLessonPostWithDetails;
}

/**
 * Velinin oluşturduğu özel ders ilanını kapatmasını sağlar.
 */
export async function closePrivateLessonPost(
  supabase: SupabaseClient<Database>,
  parentId: string,
  postId: string,
): Promise<void> {
  const { data: post, error: findError } = await looseFrom<LessonPostStatusRow>(
    supabase,
    "private_lesson_posts",
  )
    .select("id, parent_id, status")
    .eq("id", postId)
    .single();

  if (findError || !post) {
    throw new DomainForbiddenError("İlan bulunamadı.", "NOT_FOUND");
  }

  if (post.parent_id !== parentId) {
    throw new DomainForbiddenError("Bu ilanı yalnızca ilan sahibi kapatabilir.");
  }

  const { error: updateError } = await looseFrom(supabase, "private_lesson_posts")
    .update({ status: "closed" })
    .eq("id", postId);

  if (updateError) throw updateError;
}

/**
 * Velinin oluşturduğu özel ders ilanını sistemden silmesini sağlar.
 */
export async function deletePrivateLessonPost(
  supabase: SupabaseClient<Database>,
  parentId: string,
  postId: string,
): Promise<void> {
  const { data: post, error: findError } = await looseFrom<LessonPostStatusRow>(
    supabase,
    "private_lesson_posts",
  )
    .select("id, parent_id")
    .eq("id", postId)
    .single();

  if (findError || !post) {
    throw new DomainForbiddenError("İlan bulunamadı.", "NOT_FOUND");
  }

  if (post.parent_id !== parentId) {
    throw new DomainForbiddenError("Bu ilanı yalnızca ilan sahibi silebilir.");
  }

  const { error: deleteError } = await looseFrom(supabase, "private_lesson_posts")
    .delete()
    .eq("id", postId);

  if (deleteError) throw deleteError;
}

/**
 * Velinin oluşturduğu tüm özel ders ilanlarını getirir.
 */
export async function getParentPrivateLessonPosts(
  supabase: SupabaseClient<Database>,
  parentId: string,
): Promise<PrivateLessonPostWithDetails[]> {
  const { data, error } = await looseFrom<PrivateLessonPostWithDetails>(
    supabase,
    "private_lesson_posts",
  )
    .select(
      `
      *,
      area:education_areas!area_id (id, area_name),
      parent:users!parent_id (id, full_name, avatar_url),
      child_profile:child_profiles!child_profile_id (id, display_name)
    `,
    )
    .eq("parent_id", parentId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return (data || []) as PrivateLessonPostWithDetails[];
}

/**
 * Bir ilana gelen teklifleri getirir (yalnızca ilan sahibi veli veya teklif veren öğretmen görebilir).
 */
export async function getBidsForLessonPost(
  supabase: SupabaseClient<Database>,
  postId: string,
  viewerId: string,
): Promise<PrivateLessonBidWithTeacher[]> {
  const { data: postOwnerRow } = await looseFrom<{ parent_id: string }>(
    supabase,
    "private_lesson_posts",
  )
    .select("parent_id")
    .eq("id", postId)
    .maybeSingle();

  const isPostOwner = postOwnerRow?.parent_id === viewerId;

  const query = looseFrom<PrivateLessonBidWithTeacher>(
    supabase,
    "private_lesson_bids",
  )
    .select(
      `
      *,
      teacher:users!teacher_id (
        id,
        full_name,
        avatar_url,
        is_verified,
        role
      )
    `,
    )
    .eq("post_id", postId);

  const scopedQuery = isPostOwner ? query : query.eq("teacher_id", viewerId);
  const { data, error } = await scopedQuery.order("created_at", { ascending: true });

  if (error) throw error;
  return (data || []) as PrivateLessonBidWithTeacher[];
}

/**
 * Öğretmen için branşına uygun açık özel ders ilanlarını getirir.
 * Kural:
 * 1. Öğretmenin en az 1 branşı olmalıdır.
 * 2. Öğretmen Zigo Plus / 7 günlük trial sahibi olmalıdır.
 * 3. İlanlar öğretmenin branş alanlarıyla eşleşenler olarak listelenir.
 */
export async function getMatchedLessonPostsForTeacher(
  supabase: SupabaseClient<Database>,
  teacherId: string,
): Promise<PrivateLessonPostWithDetails[]> {
  // 1. Rol kontrolü
  const { data: user, error: userError } = await supabase
    .from("users")
    .select("role")
    .eq("id", teacherId)
    .single();

  if (userError || !user || user.role !== "teacher") {
    return []; // Öğretmen değilse boş döndür
  }

  // 2. Branş kontrolü — branşı yoksa gösterme, ama hata verme
  const teacherAreaIds = await getUserInterestAreaIds(supabase, teacherId);
  if (!teacherAreaIds || teacherAreaIds.length === 0) {
    return [];
  }

  // 3. Abonelik kontrolü (Hook Modeli: Abonesiz öğretmen ilanları listede görebilir; ancak detaylar ve veli mesajı maskelenir)
  const subscription = await getUserSubscription(supabase, teacherId);
  const isPremium = Boolean(subscription.isPremium);

  // 4. Öğretmenin branşlarının jenerik isimlerini (Örn: "Matematik") bul,
  // ve veritabanındaki aynı jenerik isme sahip TÜM area_id'leri topla.
  // Bu sayede "LGS Matematik" öğreten öğretmen, "Matematik" olarak açılmış veli ilanını da görür.
  const { data: allAreas } = await supabase.from("education_areas").select("id, area_name");

  let matchingAreaIds = teacherAreaIds;
  if (allAreas && allAreas.length > 0) {
    const teacherGenericBranches = new Set(
      allAreas
        .filter((a) => teacherAreaIds.includes(a.id))
        .map((a) => displayEducationAreaName(a.area_name))
    );

    matchingAreaIds = allAreas
      .filter((a) => teacherGenericBranches.has(displayEducationAreaName(a.area_name)))
      .map((a) => a.id);
  }

  if (matchingAreaIds.length === 0) {
    return [];
  }

  // 5. Eşleşen ilanları getir
  const { data: posts, error: postsError } = await looseFrom<PrivateLessonPostWithDetails>(
    supabase,
    "private_lesson_posts",
  )
    .select(
      `
      *,
      area:education_areas!area_id (id, area_name),
      parent:users!parent_id (id, full_name, avatar_url),
      child_profile:child_profiles!child_profile_id (id, display_name)
    `,
    )
    .in("area_id", matchingAreaIds)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(50);

  if (postsError) throw postsError;

  // 5. Öğretmenin bu ilanlara daha önce verdiği teklifleri bağla
  const postIds = (posts || []).map((p) => p.id);
  let myBids: Array<{ post_id: string }> = [];
  if (postIds.length > 0) {
    const { data: bids } = await looseFrom<{ post_id: string }>(supabase, "private_lesson_bids")
      .select("*")
      .eq("teacher_id", teacherId)
      .in("post_id", postIds);
    myBids = bids || [];
  }

  const myBidsMap = new Map(myBids.map((b) => [b.post_id, b]));

  return ((posts || []).map((p) => {
    if (!isPremium) {
      return {
        ...p,
        parent_id: "locked",
        child_profile_id: null,
        district: null,
        description: "Velinin mesajı ve talebin tüm detayları Zigo Plus ile açılır.",
        parent: p.parent ? { id: "locked", full_name: "Veli (Zigo Plus ile açılır)", avatar_url: null } : null,
        child_profile: null,
        my_bid: null,
      };
    }
    return {
      ...p,
      my_bid: myBidsMap.get(p.id) || null,
    };
  })) as PrivateLessonPostWithDetails[];
}

/**
 * Öğretmenin ilana teklif vermesi.
 * Kural:
 * - Öğretmen ilanın branşına sahip olmalı.
 * - İlan açık olmalı ve toplam teklif 5'ten az olmalı.
 * - Öğretmen Zigo Plus sahibi olmalı.
 * - Tek öğretmen ilana yalnızca 1 teklif verebilir.
 */
export async function createPrivateLessonBid(
  supabase: SupabaseClient<Database>,
  teacherId: string,
  rawInput: CreatePrivateLessonBidInput,
): Promise<PrivateLessonBidWithTeacher> {
  const input = createPrivateLessonBidSchema.parse(rawInput);

  // 1. Öğretmen rol & abonelik kontrolü
  const { data: teacher, error: teacherError } = await supabase
    .from("users")
    .select("role, is_verified, full_name")
    .eq("id", teacherId)
    .single();

  if (teacherError || !teacher || teacher.role !== "teacher") {
    throw new DomainForbiddenError("Yalnızca öğretmenler özel ders teklifi verebilir.");
  }

  const subscription = await getUserSubscription(supabase, teacherId);
  if (!subscription.isPremium) {
    throw new DomainForbiddenError(
      "Özel ders teklifi gönderebilmek için Zigo Plus Öğretmen Aboneliği gereklidir.",
    );
  }

  // 2. İlan durumu kontrolü
  const { data: post, error: postError } = await looseFrom<LessonPostStatusRow>(
    supabase,
    "private_lesson_posts",
  )
    .select("id, area_id, status, bids_count, parent_id")
    .eq("id", input.postId)
    .single();

  if (postError || !post) {
    throw new DomainForbiddenError("İlan bulunamadı.", "NOT_FOUND");
  }

  if (post.status !== "open" || post.bids_count >= 5) {
    throw new DomainForbiddenError("Bu ilan maksimum teklif sayısına (5 teklif) ulaştığı için kapanmıştır.");
  }

  // 3. Branş uygunluğu kontrolü (esnek genel branş adı eşleşmesi dahil)
  const teacherAreaIds = await getUserInterestAreaIds(supabase, teacherId);
  let hasMatchingArea = teacherAreaIds.includes(post.area_id);
  if (!hasMatchingArea && teacherAreaIds.length > 0) {
    const { data: allAreas } = await supabase.from("education_areas").select("id, area_name");
    if (allAreas && allAreas.length > 0) {
      const teacherGenericBranches = new Set(
        allAreas
          .filter((a) => teacherAreaIds.includes(a.id))
          .map((a) => displayEducationAreaName(a.area_name)),
      );
      const targetArea = allAreas.find((a) => a.id === post.area_id);
      if (targetArea && teacherGenericBranches.has(displayEducationAreaName(targetArea.area_name))) {
        hasMatchingArea = true;
      }
    }
  }
  if (!hasMatchingArea) {
    throw new DomainForbiddenError("Bu ilan için uygun branşa sahip değilsiniz.");
  }

  // 4. Teklif ekle
  const { data: bid, error: insertError } = await looseFrom<PrivateLessonBidWithTeacher>(
    supabase,
    "private_lesson_bids",
  )
    .insert({
      post_id: input.postId,
      teacher_id: teacherId,
      price_per_hour_try: input.pricePerHourTry,
      message: input.message,
      status: "pending",
    })
    .select(
      `
      *,
      teacher:users!teacher_id (
        id,
        full_name,
        avatar_url,
        is_verified,
        role
      )
    `,
    )
    .single();

  if (insertError) {
    if (insertError.code === "23505") {
      throw new DomainForbiddenError("Bu ilana zaten bir teklif vermişsiniz.");
    }
    throw insertError;
  }

  // 5. Veliye bildirim gönder (İç Bildirim & Push Bildirimi)
  try {
    if (post.parent_id && post.parent_id !== teacherId) {
      // Sistem içi bildirim tablosuna ekle
      await supabase.from("notifications").insert({
        user_id: post.parent_id,
        actor_id: teacherId,
        kind: "lesson_bid",
        message: `${teacher?.full_name || "Bir öğretmen"} özel ders talebinize ${input.pricePerHourTry} ₺/saat teklif verdi.`,
        post_id: input.postId,
      });

      // OneSignal Web Push bildirimi gönder
      const { sendPushToUser } = await import("@/lib/server/onesignal");
      await sendPushToUser(post.parent_id, {
        title: "🎯 Yeni Özel Ders Teklifi!",
        message: `${teacher?.full_name || "Bir öğretmen"} özel ders talebinize ${input.pricePerHourTry} ₺/saat teklif verdi.`,
        url: "/profile",
      });
    }
  } catch (notifErr) {
    console.warn("[Private Lesson Bid] Veliye bildirim gönderilirken hata oluştu:", notifErr);
  }

  return bid as PrivateLessonBidWithTeacher;
}
