import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";

const safeRevalidateTag = revalidateTag as unknown as (tag: string) => void;

import { tryIsCurrentUserPlatformAdmin } from "@/lib/domain/admin";
import { extractErrorMessage, respondWithDomainError } from "@/lib/domain/api-errors";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { createSocialPost, createSocialPostSchema, deleteSocialPost, getSocialFeed, SOCIAL_FEED_CACHE_TAG, socialFeedCacheTag, updateSocialPost, updateSocialPostSchema } from "@/lib/domain/social";
import { getUserSubscription } from "@/lib/domain/subscription";
import { assertTeacherCreatorPlus, socialPostRequiresTeacherCreatorPlus } from "@/lib/domain/teacher-creator-plus";
import { checkRateLimitAsync } from "@/lib/server/rate-limit";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function uploadedObjectPaths(mediaUrl: string | undefined) {
  if (!mediaUrl) return [];
  let values: string[];
  try {
    values = mediaUrl.trim().startsWith("[")
      ? (JSON.parse(mediaUrl) as unknown[]).filter((value): value is string => typeof value === "string")
      : [mediaUrl];
  } catch {
    return [];
  }
  return values.flatMap((value) => {
    try {
      const path = new URL(value, "https://zigo.local").searchParams.get("path");
      return path ? [path] : [];
    } catch {
      return [];
    }
  });
}

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);
    const searchParams = new URL(request.url).searchParams;
    const rawLimit = Number(searchParams.get("limit") ?? 30);
    const rawOffset = Number(searchParams.get("offset") ?? 0);
    const cursor = searchParams.get("cursor");
    const sponsoredFilter = searchParams.get("sponsored");
    const postTypeParam = searchParams.get("postType");
    const postTypes = postTypeParam
      ? postTypeParam.split(",").filter((value): value is "normal" | "quiz" | "micro" =>
        value === "normal" || value === "quiz" || value === "micro",
      )
      : undefined;
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 30;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

    if (sponsoredFilter === "mine") {
      if (!profile) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const { data: ownAds, error: ownAdsError } = await supabase
        .from("social_posts")
        .select(
          "id, caption, sponsored_label, sponsored_status, sponsored_expires_at, sponsored_click_count, sponsored_target_url, created_at",
        )
        .eq("author_id", profile.id)
        .not("sponsored_label", "is", null)
        .not("sponsored_target_url", "is", null)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (ownAdsError) {
        return NextResponse.json({ error: ownAdsError.message }, { status: 400 });
      }
      return NextResponse.json({ data: ownAds ?? [] });
    }

    const page = await getSocialFeed(supabase, profile?.id, {
      limit,
      cursor: cursor ?? undefined,
      offset: cursor ? undefined : offset,
      postTypes,
    });

    return NextResponse.json({
      data: page.posts,
      meta: {
        count: page.posts.length,
        hasMore: Boolean(page.nextCursor),
        limit,
        offset: cursor ? undefined : offset,
        nextCursor: page.nextCursor,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Social posts could not be loaded.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      console.warn("[SERVER_POST_REJECTED] Unauthorized: No profile found.");
      return NextResponse.json({ error: "Gönderi paylaşmak için lütfen giriş yapın." }, { status: 401 });
    }

    if (profile.account_status === "closed" || profile.account_status === "suspended") {
      console.warn("[SERVER_POST_REJECTED] Account closed or suspended:", profile.account_status);
      return NextResponse.json({ error: "Kısıtlanmış veya kapatılmış hesaplar gönderi yayınlayamaz." }, { status: 403 });
    }

    const ALLOWED_PUBLISHER_ROLES = new Set([
      "teacher",
      "education_institution",
      "education_platform",
      "publisher",
      "student",
      "parent",
    ]);

    const subscription = await getUserSubscription(supabase, profile.id);
    const isAdmin = Boolean(subscription?.isAdmin) || (await tryIsCurrentUserPlatformAdmin(supabase));

    if (!isAdmin && !ALLOWED_PUBLISHER_ROLES.has(profile.role)) {
      console.warn("[SERVER_POST_REJECTED] Role check failed:", profile.role);
      return NextResponse.json({ error: "Gönderi paylaşmak için öğretmen, yayıncı/kurum, veya Zigo Plus abonesi öğrenci/veli hesabı gereklidir." }, { status: 403 });
    }

    if (!isAdmin) {
      const rateLimit = await checkRateLimitAsync(`social-post:${profile.id}`, 10, 60_000);
      if (!rateLimit.allowed) {
        return NextResponse.json(
          { error: "Çok hızlı gönderi paylaşıyorsun. Lütfen 1 dakika bekle.", code: "RATE_LIMITED" },
          { status: 429, headers: { "Retry-After": String(rateLimit.retryAfterSeconds) } },
        );
      }
    }

    const isSubscribed = Boolean(isAdmin || subscription?.isPremium);

    if (!isAdmin && (profile.role === "student" || profile.role === "parent")) {
      if (!isSubscribed) {
        console.warn("[SERVER_POST_REJECTED] Unsubscribed student/parent attempted post creation:", profile.id);
        return NextResponse.json(
          { error: "Öğrenciler ve Veliler gönderi paylaşabilmek için aktif bir Zigo Plus abonesi olmalıdır." },
          { status: 403 },
        );
      }
    }

    if (!isAdmin && profile.role === "teacher" && !profile.is_verified) {
      console.warn("[SERVER_POST_REJECTED] Unverified teacher attempted post creation:", profile.id);
      return NextResponse.json(
        { error: "Gönderi yayınlama yetkiniz bulunmuyor. Yalnızca doğrulanmış branş öğretmenleri gönderi paylaşabilir. Hesabınızın doğrulanması için destek ekibiyle iletişime geçebilirsiniz." },
        { status: 403 },
      );
    }

    const rawBody = await request.json();
    const body = createSocialPostSchema.parse(rawBody);
    const areaId = body.areaId;

    const trOffsetMs = 3 * 60 * 60 * 1000;
    const trNow = new Date(Date.now() + trOffsetMs);
    const startOfDay = new Date(
      Date.UTC(trNow.getUTCFullYear(), trNow.getUTCMonth(), trNow.getUTCDate()) - trOffsetMs,
    );

    let dailyPostCount = 0;
    try {
      const { count, error: countError } = await supabase
        .from("social_posts")
        .select("id", { count: "exact", head: true })
        .eq("author_id", profile.id)
        .gte("created_at", startOfDay.toISOString());
      if (countError) {
        return NextResponse.json(
          { error: "Günlük gönderi limiti şu anda doğrulanamadı. Lütfen tekrar deneyin." },
          { status: 503 },
        );
      }
      dailyPostCount = count ?? 0;
    } catch {
      return NextResponse.json(
        { error: "Günlük gönderi limiti şu anda doğrulanamadı. Lütfen tekrar deneyin." },
        { status: 503 },
      );
    }

    const isStudentOrParent = profile.role === "student" || profile.role === "parent";
    const isCreator = !isStudentOrParent; // teacher, education_institution, education_platform, publisher

    // Paylaşım Limitleri:
    // - Platform Admin: SINIRSIZ (Infinity)
    // - Öğrenci & Veli (Zigo Plus): Günde maksimum 2 gönderi
    // - İçerik Üreticileri (Öğretmen, Kurum, Platform, Yayınevi):
    //     * Abone ise: SINIRSIZ (Infinity)
    //     * Abone değilse: Günde 1 gönderi (MAX_DAILY_POSTS = 1)
    let MAX_DAILY_POSTS = 1;
    if (isAdmin) {
      MAX_DAILY_POSTS = Infinity;
    } else if (isStudentOrParent) {
      MAX_DAILY_POSTS = 2;
    } else if (isCreator) {
      MAX_DAILY_POSTS = isSubscribed ? Infinity : 1;
    }

    if (dailyPostCount >= MAX_DAILY_POSTS) {
      console.warn("[SERVER_POST_REJECTED] Daily post limit reached:", dailyPostCount, "Limit:", MAX_DAILY_POSTS);
      return NextResponse.json(
        { 
          error: isCreator 
            ? `Abonesiz kullanıcılar günde en fazla 1 gönderi paylaşabilir. Sınırsız paylaşım için Zigo Plus'a geçin.`
            : `Günlük maksimum gönderi paylaşım sınırına (${MAX_DAILY_POSTS} gönderi) ulaştınız.` 
        },
        { status: 429 },
      );
    }

    if (socialPostRequiresTeacherCreatorPlus(body)) {
      if (body.premiumPrepLabel || body.premiumPrepUrl) {
        assertTeacherCreatorPlus(subscription, profile.role, "yazılı hazırlık linki", { isPlatformAdmin: isAdmin });
      }
      if (body.sponsoredLabel || body.sponsoredTargetUrl) {
        assertTeacherCreatorPlus(subscription, profile.role, "sponsorlu reklam", { isPlatformAdmin: isAdmin });
      }
      if (body.postType === "quiz" || body.quizId) {
        assertTeacherCreatorPlus(subscription, profile.role, "quiz gönderisi", { isPlatformAdmin: isAdmin });
      }
    }

    const postPayload = {
      authorId: profile.id,
      caption: body.caption,
      mediaUrl: body.mediaUrl ?? "",
      mediaType: body.mediaType,
      isReel: body.isReel,
      areaId,
      // Öğrenci ve veliler keşfete düşmesin, sadece takipçileri görsün:
      targetAudience: isStudentOrParent ? "followers" : body.targetAudience,
      targetGrade: body.targetGrade,
      postType: body.postType,
      title: body.title,
      content: body.content,
      quizId: body.quizId,
      premiumPrepLabel: body.premiumPrepLabel,
      premiumPrepUrl: body.premiumPrepUrl,
      sponsoredLabel: body.sponsoredLabel,
      sponsoredTargetUrl: body.sponsoredTargetUrl,
      externalUrl: body.externalUrl,
      followersOnly: body.followersOnly,
      followersOnlyComments: body.followersOnlyComments,
      subscribersOnly: body.subscribersOnly,
      subscribersOnlyComments: body.subscribersOnlyComments,
      teaserText: body.teaserText,
    };

    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
    const post = await createSocialPost(dbClient, postPayload);

    const paths = uploadedObjectPaths(body.mediaUrl ?? undefined);
    if (paths.length > 0) {
      const mediaDb = dbClient as unknown as {
        from: (table: "media_uploads") => {
          update: (value: Record<string, unknown>) => {
            eq: (column: string, value: string) => {
              in: (column: string, values: string[]) => Promise<{ error: unknown }>;
            };
          };
        };
      };
      const { error: lifecycleError } = await mediaDb.from("media_uploads")
        .update({ status: "attached", post_id: post.id, attached_at: new Date().toISOString() })
        .eq("owner_id", profile.id)
        .in("object_path", paths);
      if (lifecycleError) console.error("[MEDIA_LIFECYCLE_ATTACH_ERROR]", lifecycleError);
    }

    safeRevalidateTag(SOCIAL_FEED_CACHE_TAG);
    safeRevalidateTag(socialFeedCacheTag(profile.id));

    try {
      const { revalidatePath } = await import("next/cache");
      revalidatePath("/");
      revalidatePath("/feed");
      revalidatePath("/profile");
      revalidatePath("/teacher");
    } catch {
      // Revalidate is best-effort; post creation must not fail here.
    }

    return NextResponse.json({ data: post, meta: { action: "create-post", areaId } }, { status: 201 });
  } catch (error) {
    console.error("[SERVER_POST_ERROR_CAUGHT]", error);
    if (error instanceof z.ZodError) {
      console.error("[SERVER_POST_ZOD_ERRORS]", error.issues);
      const zodMsg = error.issues.map((i) => i.message).filter(Boolean).join(" ") ||
        "Lütfen bir açıklama yazın, geçerli bir ders/ilgi alanı seçin ve geçerli bir içerik kullanın.";
      return NextResponse.json({ error: zodMsg }, { status: 400 });
    }

    const errMessage = extractErrorMessage(error, "");
    if (errMessage.includes("row-level security") || errMessage.includes("policy")) {
      return NextResponse.json(
        { error: "Gönderi yayınlama yetkiniz bulunmuyor. Yalnızca branş öğretmenleri atanan alanlarında gönderi paylaşabilir." },
        { status: 403 },
      );
    }

    return respondWithDomainError(
      error,
      errMessage || "Gönderi yayınlanamadı. Lütfen bilgileri kontrol edip tekrar deneyin.",
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Gönderi düzenlemek için lütfen giriş yapın." }, { status: 401 });
    }

    if (profile.account_status === "closed" || profile.account_status === "suspended") {
      return NextResponse.json({ error: "Kısıtlanmış veya kapatılmış hesaplar gönderi düzenleyemez." }, { status: 403 });
    }

    const rawBody = await request.json();
    const body = updateSocialPostSchema.parse(rawBody);

    const updatePayload = {
      postId: body.postId,
      authorId: profile.id,
      caption: body.caption,
      title: body.title,
      content: body.content,
      areaId: body.areaId,
      targetAudience: body.targetAudience,
      targetGrade: body.targetGrade,
      externalUrl: body.externalUrl,
    };

    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
    const post = await updateSocialPost(dbClient, updatePayload);

    safeRevalidateTag(SOCIAL_FEED_CACHE_TAG);
    safeRevalidateTag(socialFeedCacheTag(profile.id));

    return NextResponse.json({ data: post, meta: { action: "update-post", postId: body.postId } }, { status: 200 });
  } catch (error) {
    console.error("[SERVER_POST_UPDATE_ERROR]", error);
    if (error instanceof z.ZodError) {
      const zodMsg = error.issues.map((i) => i.message).filter(Boolean).join(" ") || "Geçersiz düzenleme bilgisi.";
      return NextResponse.json({ error: zodMsg }, { status: 400 });
    }

    const errMessage = extractErrorMessage(error, "");
    // Teachers can publish only in assigned education areas.
    return respondWithDomainError(
      error,
      errMessage || "Gönderi düzenlenemedi. Lütfen bilgileri kontrol edip tekrar deneyin.",
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const profile = await getCurrentProfile(supabase);

    if (!profile) {
      return NextResponse.json({ error: "Gönderi silmek için lütfen giriş yapın." }, { status: 401 });
    }

    if (profile.account_status === "closed" || profile.account_status === "suspended") {
      return NextResponse.json({ error: "Kısıtlanmış veya kapatılmış hesaplar gönderi silemez." }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");

    if (!postId) {
      return NextResponse.json({ error: "Silinecek gönderi ID'si belirtilmedi." }, { status: 400 });
    }

    const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
    await deleteSocialPost(dbClient, postId, profile.id);

    safeRevalidateTag(SOCIAL_FEED_CACHE_TAG);
    safeRevalidateTag(socialFeedCacheTag(profile.id));

    return NextResponse.json({ data: { success: true } }, { status: 200 });
  } catch (error) {
    console.error("[SERVER_POST_DELETE_ERROR]", error);
    const errMessage = extractErrorMessage(error, "");
    return respondWithDomainError(
      error,
      errMessage || "Gönderi silinemedi. Lütfen tekrar deneyin.",
    );
  }
}
