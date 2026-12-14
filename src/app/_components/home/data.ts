import { unstable_cache } from "next/cache";

import type { SocialMediaSceneName } from "@/components/social-media-scenes";
import { displayEducationAreaName } from "@/lib/domain/education-catalog";
import type { UserRole } from "@/lib/supabase/database.types";

/* ─── Shared display types ─── */

export type DisplayStory = {
  id: string;
  creatorId: string | null;
  name: string;
  handle: string;
  accent: string;
  mediaUrl: string | null;
  avatarUrl?: string | null;
  progress: number;
  href: string;
  status: "create" | "unread" | "watched";
  storyKind?: "daily-mission" | "regular";
  showLiveBadge?: boolean;
  showNewBadge?: boolean;
  missionMeta?: string;
  isSubscribersOnly?: boolean;
};

export type DisplayPost = {
  postId?: string;
  authorId?: string;
  authorName: string;
  authorRole?: string;
  coAuthorId?: string;
  coAuthorName?: string;
  handle: string;
  verified: boolean;
  caption: string;
  gradient: string;
  likes: number;
  comments: number;
  shares?: number;
  badge: string;
  area: string;
  mediaUrl: string | null;
  mediaType: string;
  scene?: SocialMediaSceneName;
  isLiked: boolean;
  isSaved: boolean;
  isFollowingCreator: boolean;
  canFollowCreator: boolean;
  createdAt?: string;
  premiumPrepLabel?: string;
  showPremiumPrep?: boolean;
  canOpenPremiumPrep?: boolean;
  sponsoredLabel?: string;
  sponsoredDisclosure?: string | null;
  showSponsored?: boolean;
  canOpenSponsored?: boolean;
  isSponsoredActive?: boolean;
  avatarUrl?: string | null;
  areaId?: number;
  isOwner?: boolean;
  locationName?: string | null;
  city?: string | null;
  district?: string | null;
  externalUrl?: string | null;
  canOpenExternalLink?: boolean;
  isFollowersOnly?: boolean;
  isFollowersOnlyLocked?: boolean;
  isSubscribersOnly?: boolean;
  isSubscribersOnlyLocked?: boolean;
  subscribersOnlyComments?: boolean;
  creatorSubscriptionPrice?: number;
  teaserText?: string | null;
  followersOnlyComments?: boolean;
};

export type DisplaySuggestedCreator = {
  id?: string;
  name: string;
  handle: string;
  area: string;
  href: string;
  isFollowing: boolean;
};

export type ReelSpotlightItem = {
  title: string;
  creator: string;
  gradient: string;
  scene: SocialMediaSceneName;
  mediaUrl?: string | null;
  mediaType?: string;
  href: string;
};

export type HomeTeacherInsights = {
  inboxCount: number;
  postCount: number;
} | null;

/* ─── Demo data ─── */

export const demoStories: DisplayStory[] = [
  {
    id: "your-story",
    creatorId: null,
    name: "Your Spark",
    handle: "you",
    accent: "from-crystal to-fuchsia-500",
    mediaUrl: null,
    href: "/create?mode=story",
    progress: 0,
    status: "create",
  },
  {
    id: "aylin",
    creatorId: null,
    name: "Aylin",
    handle: "aylinmath",
    accent: "from-amber-400 to-orange-500",
    mediaUrl: null,
    href: "/sparks",
    progress: 18,
    status: "unread",
  },
  {
    id: "mert",
    creatorId: null,
    name: "Mert",
    handle: "mertlab",
    accent: "from-emerald-500 to-teal-500",
    mediaUrl: null,
    href: "/sparks",
    progress: 42,
    status: "unread",
  },
  {
    id: "zigo",
    creatorId: null,
    name: "Zigo",
    handle: "zigodaily",
    accent: "from-sky-400 to-indigo-500",
    mediaUrl: null,
    href: "/sparks",
    progress: 76,
    status: "watched",
  },
  {
    id: "coding",
    creatorId: null,
    name: "Coding",
    handle: "codeclub",
    accent: "from-pink-500 to-rose-500",
    mediaUrl: null,
    href: "/sparks",
    progress: 12,
    status: "unread",
  },
];

import { cache } from "react";

import { hasSupabaseEnv } from "@/lib/config";
import { allowDemoContent } from "@/lib/domain/demo-env";
import { getDailyMissionProgress } from "@/lib/domain/learning";
import { getCachedUserProfile } from "@/lib/domain/profiles.server";
import {
  type ActiveStory,
  getActiveStories as getRawActiveStories,
  getFollowingFeed,
  getSocialFeed,
  getSuggestedCreators as getRawSuggestedCreators,
  searchSocialPosts,
  type SocialFeedPost,
} from "@/lib/domain/social";
import { getUserSubscription } from "@/lib/domain/subscription";
import { getTeacherFeedInsights } from "@/lib/domain/teacher-inbox";
import { buildDemoPosts, buildDemoSuggestedCreators } from "@/lib/i18n/demo-feed";
import { getServerMessages } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const getActiveStories = cache(async (supabase: Parameters<typeof getRawActiveStories>[0]) => {
  return getRawActiveStories(supabase);
});

const getSuggestedCreators = cache(async (
  supabase: Parameters<typeof getRawSuggestedCreators>[0],
  viewerId?: string,
  limit?: number,
) => {
  return getRawSuggestedCreators(supabase, viewerId, limit);
});

export type PublicPreviewTeacherPost = {
  id: string;
  authorName: string;
  authorRole: string;
  area: string;
  title: string | null;
  caption: string;
  mediaUrl: string | null;
  avatarUrl: string | null;
  likes: number;
  comments: number;
};

const fetchCachedPublicTeacherPreviewPosts = unstable_cache(
  async (limit: number): Promise<PublicPreviewTeacherPost[]> => {
    const adminClient = createAdminClient();
    if (!adminClient) return [];
    const page = await getSocialFeed(adminClient, undefined, { limit: Math.max(limit * 2, 12) });
    return page.posts
      .filter((p) => p.author?.role === "teacher" && p.author?.is_verified)
      .slice(0, limit)
      .map((p) => ({
        id: p.id,
        authorName: p.author?.full_name?.trim() || "Branş Öğretmeni",
        authorRole: "Branş Öğretmeni",
        area: displayEducationAreaName(p.area?.area_name) || "Ders Paylaşımı",
        title: p.title ?? null,
        caption: p.caption ?? "",
        mediaUrl: p.media_url ?? null,
        avatarUrl: p.author?.avatar_url ?? null,
        likes: p.likes_count ?? 0,
        comments: p.comments_count ?? 0,
      }));
  },
  ["public-teacher-preview-posts"],
  { revalidate: 60 },
);

export async function getPublicTeacherPreviewPosts(limit = 6): Promise<PublicPreviewTeacherPost[]> {
  if (!hasSupabaseEnv()) return [];
  try {
    return await fetchCachedPublicTeacherPreviewPosts(limit);
  } catch {
    return [];
  }
}

export const getCachedLeaderboard = unstable_cache(
  async () => {
    const db = createAdminClient();
    if (!db) return [];
    const { data: topUsers } = await db
      .from("users")
      .select("id, full_name, total_points")
      .gt("total_points", 0)
      .order("total_points", { ascending: false })
      .limit(3);
    return topUsers ?? [];
  },
  ["right-panel-leaderboard"],
  { revalidate: 60 },
);

export const getCachedCommunityStats = unstable_cache(
  async () => {
    const db = createAdminClient();
    if (!db) return { teacherCount: 0, postCount: 0 };
    const [{ count: teacherCount }, { count: postCount }] = await Promise.all([
      db.from("users").select("*", { count: "exact", head: true }).eq("role", "teacher").eq("is_verified", true),
      db.from("social_posts").select("*", { count: "exact", head: true }).eq("is_discoverable", true),
    ]);
    return { teacherCount: teacherCount ?? 0, postCount: postCount ?? 0 };
  },
  ["right-panel-community-stats"],
  { revalidate: 60 },
);

export const getCachedGuestExploreDefault = unstable_cache(
  async () => {
    const db = createAdminClient();
    if (!db) return null;
    const [fetchedPosts, suggested] = await Promise.all([
      searchSocialPosts(db, "", undefined),
      getSuggestedCreators(db, undefined, 4),
    ]);
    return { fetchedPosts, suggested };
  },
  ["guest-explore-default"],
  { revalidate: 60 },
);

export async function getHomePosts(): Promise<DisplayPost[]> {
  const m = await getServerMessages();

  if (!hasSupabaseEnv()) {
    return allowDemoContent() ? (buildDemoPosts(m.demo) as DisplayPost[]) : [];
  }

  try {
    const supabase = await createClient();
    const profile = await getCachedUserProfile();
    if (!profile) return [];

    const feedClient = createAdminClient() ?? supabase;
    let followingPosts = await getFollowingFeed(feedClient, profile.id).catch((err) => {
      console.error("getFollowingFeed Error:", err);
      return [];
    });

    let isColdStart = false;
    // Cold Start Çözümü: Henüz kimseyi takip etmeyen kullanıcıya boş ekran göstermek yerine
    // ilgi alanına ve popülerliğe göre önerilen keşif gönderilerini getir
    if (followingPosts.length === 0) {
      isColdStart = true;
      const fallbackPage = await getSocialFeed(feedClient, profile.id, { limit: 20 }).catch(() => ({ posts: [] }));
      followingPosts = fallbackPage.posts;
    }

    if (followingPosts.length === 0) return [];

    // Limit display total to 20 for faster initial load
    const slicedPosts = followingPosts.slice(0, 20);

    // Single batch query for following status — avoids N individual round-trips
    // If posts came from getFollowingFeed, all authors (except viewer themselves) are already followed.
    const isFromFollowingFeed = isColdStart === false;
    const followedAuthorIds = slicedPosts
      .map((post) => post.author?.id)
      .filter((id): id is string => Boolean(id) && id !== profile?.id);

    let followedSet = new Set<string>();
    if (isFromFollowingFeed) {
      followedSet = new Set(followedAuthorIds);
    } else if (profile && followedAuthorIds.length > 0) {
      const { data: followRows } = await supabase
        .from("follows")
        .select("following_id")
        .eq("follower_id", profile.id)
        .in("following_id", followedAuthorIds);
      if (followRows) {
        followedSet = new Set(followRows.map((r) => r.following_id).filter(Boolean) as string[]);
      }
    }

    let creatorSubscribedSet = new Set<string>();
    if (profile && followedAuthorIds.length > 0) {
      try {
        const { data: creatorSubRows } = await (feedClient as unknown as {
          from: (table: string) => {
            select: (cols: string) => {
              eq: (col: string, val: string) => {
                in: (col2: string, vals: string[]) => {
                  eq: (col3: string, val3: string) => Promise<{ data: Array<{ creator_id: string }> | null }>;
                };
              };
            };
          };
        })
          .from("creator_subscriptions")
          .select("creator_id")
          .eq("subscriber_id", profile.id)
          .in("creator_id", followedAuthorIds)
          .eq("status", "active");

        if (creatorSubRows) {
          creatorSubscribedSet = new Set(creatorSubRows.map((r) => r.creator_id).filter(Boolean));
        }
      } catch {
        // Non-blocking
      }
    }

    const subscription = profile ? await getUserSubscription(feedClient, profile.id).catch(() => null) : null;
    const isSubscriber = Boolean(subscription?.isPremium);

    return slicedPosts.map((post, index) =>
      toDisplayPost(post, index, {
        canFollowCreator: Boolean(profile && post.author?.id && post.author.id !== profile.id),
        isFollowingCreator: Boolean(post.author?.id && followedSet.has(post.author.id)),
        isCreatorSubscriber: Boolean(post.author?.id && creatorSubscribedSet.has(post.author.id)),
        viewerRole: profile?.role ?? null,
        viewerId: profile?.id ?? null,
        isSubscriber,
      }),
    );
  } catch {
    return allowDemoContent() ? (buildDemoPosts(m.demo) as DisplayPost[]) : [];
  }
}

export async function getHomeStories(viewer: { showStudentStrip: boolean; missionDone: number; missionTotal: number }) {
  const m = await getServerMessages();
  const fe = m.feedEnhancements;
  const fx = m.feedExtras;
  let stories: DisplayStory[] = [];

  if (!hasSupabaseEnv()) {
    if (!allowDemoContent()) return [];
    stories = demoStories
      .filter((story) => story.id !== "your-story")
      .map((story) => ({
        ...story,
        name: story.name,
        showNewBadge: story.status === "unread",
      }));
  } else {
    try {
      const supabase = await createClient();
      const [profile, activeStories] = await Promise.all([
        getCachedUserProfile(),
        getActiveStories(supabase),
      ]);
      const createStoryEntry: DisplayStory[] =
        profile?.role === "teacher" && profile.is_verified
          ? [
              {
                id: "your-story",
                creatorId: profile.id,
                name: fx.yourSpark,
                handle: "create",
                accent: "from-crystal to-fuchsia-500",
                mediaUrl: null,
                avatarUrl: profile.avatar_url,
                href: "/create?mode=spark",
                progress: 0,
                status: "create",
              },
            ]
          : [];

      stories = [
        ...createStoryEntry,
        ...groupStoriesByCreator(activeStories).map((story) => toDisplayStory(story)),
      ];
    } catch {
      return allowDemoContent() ? (demoStories.filter((s) => s.id !== "your-story") as DisplayStory[]) : [];
    }
  }

  if (!viewer.showStudentStrip) return stories;

  const missionProgress = Math.min(
    100,
    Math.max(12, Math.round((viewer.missionDone / Math.max(1, viewer.missionTotal)) * 100)),
  );
  const dailyMission: DisplayStory = {
    id: "daily-mission",
    creatorId: null,
    name: fe.dailyMission,
    handle: "mission",
    accent: "from-amber-400 via-orange-500 to-rose-500",
    mediaUrl: null,
    avatarUrl: null,
    href: "/micro",
    progress: missionProgress,
    status: "unread",
    storyKind: "daily-mission",
    missionMeta: fe.dailyMissionMeta
      .replace("{done}", String(viewer.missionDone))
      .replace("{total}", String(viewer.missionTotal)),
  };

  return [dailyMission, ...stories];
}

function toDisplayStory(story: ActiveStory): DisplayStory {
  const name = story.author?.full_name ?? "Zigo";
  const status = getStoryStatus(story.created_at);
  const isVerifiedTeacher = Boolean(story.author?.is_verified && story.author.role === "teacher");
  const isSubscribersOnly = Boolean((story as unknown as { subscribers_only?: boolean }).subscribers_only);
  return {
    id: story.id,
    creatorId: story.author?.id ?? null,
    name,
    handle: name.toLowerCase().replaceAll(" ", ""),
    accent: isSubscribersOnly ? "from-purple-600 via-fuchsia-600 to-indigo-600" : "from-crystal to-fuchsia-500",
    mediaUrl: story.media_url,
    avatarUrl: story.author?.avatar_url ?? (story.media_url?.match(/\.(jpg|jpeg|png|webp|gif)/i) ? story.media_url : null),
    progress: getStoryProgress(story.created_at),
    href: story.author?.id ? `/sparks?creatorId=${story.author.id}` : "/sparks",
    status,
    showLiveBadge: isVerifiedTeacher && status === "unread" && Date.now() - new Date(story.created_at).getTime() < 1000 * 60 * 60,
    showNewBadge: !isVerifiedTeacher && status === "unread",
    isSubscribersOnly,
  };
}

function getStoryStatus(createdAt: string): DisplayStory["status"] {
  const ageMs = Date.now() - new Date(createdAt).getTime();
  return ageMs < 1000 * 60 * 60 * 8 ? "unread" : "watched";
}

function getStoryProgress(createdAt: string) {
  const ageMs = Math.max(0, Date.now() - new Date(createdAt).getTime());
  const storyWindowMs = 1000 * 60 * 60 * 24;
  return Math.min(96, Math.max(8, Math.round((ageMs / storyWindowMs) * 100)));
}

function groupStoriesByCreator(stories: ActiveStory[]) {
  const grouped = new Map<string, ActiveStory>();

  for (const story of stories) {
    const key = story.author?.id ?? story.id;
    if (!grouped.has(key)) {
      grouped.set(key, story);
    }
  }

  return [...grouped.values()];
}

export function toDisplayPost(
  post: SocialFeedPost,
  index: number,
  followState: {
    canFollowCreator?: boolean;
    isFollowingCreator?: boolean;
    viewerRole?: UserRole | null;
    viewerId?: string | null;
    isSubscriber?: boolean;
    isCreatorSubscriber?: boolean;
    creatorSubscriptionPrice?: number;
  } = {},
): DisplayPost {
  const authorName = post.author?.full_name ?? "Zigo Creator";
  const displayPost: DisplayPost = {
    postId: post.id,
    authorId: post.author?.id,
    authorName,
    authorRole: post.author?.role,
    coAuthorId: post.co_author?.id,
    coAuthorName: post.co_author?.full_name,
    handle: authorName.toLowerCase().replaceAll(" ", ""),
    verified: Boolean(post.author?.is_verified),
    caption: post.caption,
    gradient:
      index % 3 === 0
        ? "from-violet-600 via-fuchsia-500 to-rose-400"
        : index % 3 === 1
          ? "from-emerald-500 via-teal-500 to-cyan-500"
          : "from-amber-400 via-orange-500 to-rose-500",
    likes: post.likes_count,
    comments: post.comments_count,
    shares: post.shares_count,
    badge: post.is_reel ? "Micro" : "Post",
    area: displayEducationAreaName(post.area?.area_name) || "Eşleşen öğrenme",
    areaId: post.area_id ?? undefined,
    mediaUrl: post.media_url,
    mediaType: post.media_type,
    isLiked: post.is_liked,
    isSaved: post.is_saved,
    isFollowingCreator: Boolean(followState.isFollowingCreator),
    canFollowCreator: Boolean(followState.canFollowCreator),
    isOwner: Boolean(followState.viewerId && post.author?.id && followState.viewerId === post.author.id),
    createdAt: post.created_at,
    premiumPrepLabel: post.premium_prep_label ?? undefined,
    showPremiumPrep: Boolean(
      post.has_premium_prep &&
        post.premium_prep_label &&
        (followState.viewerRole === "student" || followState.viewerRole === "parent"),
    ),
    canOpenPremiumPrep: post.can_open_premium_prep,
    sponsoredLabel: post.sponsored_label ?? undefined,
    sponsoredDisclosure: post.sponsored_disclosure,
    showSponsored: Boolean(post.has_sponsored && post.sponsored_label),
    canOpenSponsored: post.can_open_sponsored,
    isSponsoredActive: post.is_sponsored_active,
    avatarUrl: post.author?.avatar_url ?? null,
    locationName: (post as unknown as { location_name?: string | null }).location_name ?? null,
    city: (post as unknown as { city?: string | null }).city ?? null,
    district: (post as unknown as { district?: string | null }).district ?? null,
    externalUrl: (post as unknown as { external_url?: string | null }).external_url ?? null,
    canOpenExternalLink: Boolean(followState.isSubscriber),
    teaserText: (post as unknown as { teaser_text?: string | null }).teaser_text ?? null,
    followersOnlyComments: (post as unknown as { followers_only_comments?: boolean }).followers_only_comments ?? false,
    isFollowersOnly: post.isFollowersOnly,
    isSubscribersOnly: Boolean(post.subscribers_only ?? (post as unknown as { subscribers_only?: boolean }).subscribers_only),
    subscribersOnlyComments: Boolean(post.subscribers_only_comments ?? (post as unknown as { subscribers_only_comments?: boolean }).subscribers_only_comments),
    creatorSubscriptionPrice: followState.creatorSubscriptionPrice ?? 99,
  };

  const isOwner = Boolean(followState.viewerId && post.author?.id && followState.viewerId === post.author.id);
  const isSubscribersOnly = Boolean(
    post.subscribers_only || (post as unknown as { subscribers_only?: boolean }).subscribers_only,
  );
  const isSubscribersOnlyLocked = Boolean(
    isSubscribersOnly &&
    !followState.isCreatorSubscriber &&
    !isOwner,
  );

  if (isSubscribersOnlyLocked) {
    displayPost.mediaUrl = null;
    displayPost.externalUrl = null;
    displayPost.caption = (post as unknown as { teaser_text?: string | null }).teaser_text || "👑 Bu içerik yalnızca abonelere özeldir.";
    displayPost.isSubscribersOnlyLocked = true;
  }

  const isFollowersOnlyLocked = Boolean(
    post.followers_only &&
    !followState.isFollowingCreator &&
    !isOwner &&
    !isSubscribersOnlyLocked
  );

  if (isFollowersOnlyLocked) {
    displayPost.mediaUrl = null;
    displayPost.externalUrl = null;
    displayPost.caption = "Bu içerik sadece takipçilere özeldir.";
    displayPost.isFollowersOnlyLocked = true;
  }

  return displayPost;
}

export async function getHomeViewerContext(): Promise<{
  showStudentStrip: boolean;
  points: number;
  streakDays: number;
  missionDone: number;
  missionTotal: number;
  role: UserRole | null;
}> {
  if (!hasSupabaseEnv()) {
    return allowDemoContent()
      ? { showStudentStrip: true, points: 240, streakDays: 3, missionDone: 1, missionTotal: 5, role: "student" }
      : { showStudentStrip: false, points: 0, streakDays: 0, missionDone: 0, missionTotal: 5, role: null };
  }

  try {
    const supabase = await createClient();
    const profile = await getCachedUserProfile();
    if (!profile || profile.role !== "student") {
      return {
        showStudentStrip: false,
        points: 0,
        streakDays: 0,
        missionDone: 0,
        missionTotal: 5,
        role: profile?.role ?? null,
      };
    }

    const missions = await getDailyMissionProgress(supabase, profile.id);
    const missionTotal = 5;
    const missionDone = Math.min(missionTotal, missions.completedIds.length);

    return {
      showStudentStrip: true,
      points: profile.total_points ?? 0,
      streakDays: Math.max(0, missions.streakDays),
      missionDone,
      missionTotal,
      role: "student",
    };
  } catch {
    return { showStudentStrip: false, points: 0, streakDays: 0, missionDone: 0, missionTotal: 5, role: null };
  }
}

export async function getHomeTeacherInsights(): Promise<HomeTeacherInsights> {
  if (!hasSupabaseEnv()) return null;

  try {
    const supabase = await createClient();
    const profile = await getCachedUserProfile();
    if (!profile || profile.role !== "teacher") return null;
    return await getTeacherFeedInsights(supabase, profile.id);
  } catch {
    return null;
  }
}

export function buildReelSpotlights(posts: DisplayPost[], fallback: ReelSpotlightItem[]): ReelSpotlightItem[] {
  const fromPosts = posts
    .filter((post) => post.badge === "Micro" || post.mediaType === "video")
    .slice(0, 3)
    .map((post) => ({
      title: post.caption.slice(0, 28) || post.area,
      creator: post.handle,
      gradient: post.gradient,
      scene: post.scene ?? "math",
      mediaUrl: post.mediaUrl,
      mediaType: post.mediaType,
      href: post.postId ? `/post/${post.postId}` : "/micro",
    }));

  if (fromPosts.length > 0) return fromPosts;

  return fallback;
}

export async function getSuggestedCreatorsForHome(): Promise<DisplaySuggestedCreator[]> {
  if (!hasSupabaseEnv()) {
    const m = await getServerMessages();
    return allowDemoContent() ? buildDemoSuggestedCreators(m.demo) : [];
  }

  try {
    const supabase = await createClient();
    const profile = await getCachedUserProfile();
    const creators = await getSuggestedCreators(supabase, profile?.id);
    if (creators.length === 0) {
      return [];
    }

    return creators.map((creator) => ({
      id: creator.id,
      name: creator.full_name,
      handle: creator.full_name.toLowerCase().replaceAll(" ", ""),
      area: displayEducationAreaName(creator.area_name),
      href: `/profile/${creator.id}`,
      isFollowing: creator.is_following,
    }));
  } catch {
    return [];
  }
}

