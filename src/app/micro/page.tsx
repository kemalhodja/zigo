import Link from "next/link";

import { CreatorSubscriptionModal } from "@/components/creator-subscription-modal";
import { FollowButton } from "@/components/follow-button";
import { ReelActionRail } from "@/components/reel-action-rail";
import { ReelExternalLinkButton } from "@/components/reel-external-link-button";
import { ReelLearningPoints } from "@/components/reel-learning-points";
import { ReelVideoPlayer } from "@/components/reel-video-player";
import { SocialMediaScene } from "@/components/social-media-scenes";
import { SocialPill, VerifiedBadge } from "@/components/social-primitives";
import { hasSupabaseEnv, withSupabaseFallback } from "@/lib/config";
import { allowDemoContent } from "@/lib/domain/demo-env";
import { checkIsUserSubscribedToCreator } from "@/lib/domain/creator-subscription";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { getFollowingFeed, getReelFeed, getSocialPostById, isFollowing, type SocialFeedPost } from "@/lib/domain/social";
import { getUserSubscription } from "@/lib/domain/subscription";
import { getServerMessages } from "@/lib/i18n/server";
import { classifyExternalLink } from "@/lib/domain/social/link-helper";
import type { Messages } from "@/lib/i18n/types";
import { createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/lib/supabase/database.types";

function buildDemoReels(d: Messages["demo"]) {
  return [
    {
      creator: "aylinmath",
      title: d.reel1Title,
      caption: d.reel1Caption,
      color: "from-violet-600 via-fuchsia-500 to-rose-400",
      likes: "12.4K",
      scene: "math" as const,
    },
    {
      creator: "sciencewithmert",
      title: d.reel2Title,
      caption: d.reel2Caption,
      color: "from-emerald-500 via-teal-500 to-cyan-500",
      likes: "8.9K",
      scene: "science" as const,
    },
    {
      creator: "codingclub",
      title: d.reel3Title,
      caption: d.reel3Caption,
      color: "from-amber-400 via-orange-500 to-rose-500",
      likes: "6.1K",
      scene: "coding" as const,
    },
  ];
}

type ReelItem = {
  id: string;
  creator: string;
  creatorId?: string;
  title: string;
  caption: string;
  color: string;
  likes: string;
  mediaUrl?: string | null;
  mediaType?: string;
  externalUrl?: string | null;
  scene: "math" | "science" | "coding";
  verified: boolean;
  postId?: string;
  areaId?: number | null;
  quizId?: string | null;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
  isSaved: boolean;
  isFollowingCreator: boolean;
  isOwnCreator: boolean;
  isSubscribersOnly?: boolean;
  isSubscribersOnlyLocked?: boolean;
  subscribersOnlyComments?: boolean;
  creatorSubscriptionPrice?: number | null;
  teaserText?: string | null;
  creatorAvatar?: string | null;
};

type ReelsPageProps = {
  searchParams: Promise<{ feed?: string; reelId?: string }>;
};

export default async function ReelsPage({ searchParams }: ReelsPageProps) {
  const m = await getServerMessages();
  const params = await searchParams;
  const activeFeed = params.feed === "following" ? "following" : "for-you";
  const reels = await getReels(activeFeed, params.reelId);
  let viewerRole: UserRole | "guest" = "guest";
  let viewerIsSubscriber = false;
  if (hasSupabaseEnv()) {
    try {
      const supabase = await createClient();
      const profile = await getCurrentProfile(supabase);
      if (profile?.role) viewerRole = profile.role;
      if (profile?.id) {
        const subscription = await getUserSubscription(supabase, profile.id);
        viewerIsSubscriber = Boolean(subscription?.isPremium || profile.is_premium);
      }
    } catch {
      viewerRole = "guest";
      viewerIsSubscriber = false;
    }
  }

  return (
  <>
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto flex w-full max-w-md justify-center px-5 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div className="pointer-events-auto flex items-center justify-center gap-1 text-sm font-black text-white">
          <ReelFeedTabs activeFeed={activeFeed} messages={m} />
        </div>
      </div>
    <div className="h-dvh snap-y snap-mandatory overflow-y-auto bg-night">
      {reels.length === 0 ? (
        <ReelsEmptyState activeFeed={activeFeed} messages={m} />
      ) : (
        reels.map((reel, index) => (
          <ReelSection
            activeFeed={activeFeed}
            index={index}
            isSubscriber={viewerIsSubscriber}
            key={reel.id}
            messages={m}
            reel={reel}
            viewerRole={viewerRole}
          />
        ))
      )}
    </div>
  </>
  );
}

function ReelSection({
  activeFeed,
  index,
  isSubscriber,
  messages: m,
  reel,
  viewerRole,
}: {
  activeFeed: "for-you" | "following";
  index: number;
  isSubscriber: boolean;
  messages: Messages;
  reel: ReelItem;
  viewerRole: UserRole | "guest";
}) {
  const mp = m.microPage;
  const ru = m.reelUi;
  const parsedLink = classifyExternalLink(reel.externalUrl);

  return (
    <section
      className={`safe-top relative flex min-h-dvh snap-start flex-col justify-end overflow-hidden bg-gradient-to-br ${reel.color} px-5 pb-28 pt-14 text-white`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(255,255,255,0.2),transparent_18rem)]" />
      {reel.isSubscribersOnlyLocked ? (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-gradient-to-b from-purple-950/95 via-slate-950/90 to-purple-950/95 p-6 text-center backdrop-blur-2xl">
          <div className="relative mb-3 flex size-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-amber-400 text-4xl shadow-xl ring-4 ring-amber-300/30">
            👑
          </div>
          <span className="rounded-full bg-purple-500/20 border border-purple-400/30 px-3.5 py-1 text-xs font-black uppercase tracking-wider text-amber-300">
            Abonelere Özel Mikro Ders
          </span>
          <h2 className="mt-3 text-lg font-black text-white max-w-xs">
            {reel.teaserText || reel.title || "Özel Video Dersi"}
          </h2>
          <p className="mt-2 text-xs font-medium text-purple-200/90 max-w-[280px] leading-relaxed">
            Bu video dersi yalnızca @{reel.creator} aktif abonelerine açıktır.
          </p>
          {reel.creatorId ? (
            <div className="mt-6">
              <CreatorSubscriptionModal
                creatorAvatar={reel.creatorAvatar}
                creatorId={reel.creatorId}
                creatorName={reel.creator}
                initialPrice={reel.creatorSubscriptionPrice ?? 99}
                triggerButton={
                  <button
                    className="tap-scale flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-amber-400 px-6 py-3 text-xs font-black text-white shadow-lg shadow-purple-500/30 hover:brightness-110 active:scale-95 transition"
                    type="button"
                  >
                    <span>👑</span>
                    <span>Abone Ol (₺{reel.creatorSubscriptionPrice ?? 99}/ay)</span>
                  </button>
                }
              />
            </div>
          ) : null}
        </div>
      ) : reel.mediaUrl && reel.mediaType === "video" ? (
        <ReelVideoPlayer
          canOpenExternalLink={isSubscriber}
          externalUrl={reel.externalUrl}
          mediaUrl={reel.mediaUrl}
          reelId={reel.postId ?? reel.id}
        />
      ) : parsedLink?.type === "youtube" && parsedLink.youtubeEmbedUrl && isSubscriber ? (
        <div className="absolute inset-0 z-0 flex items-center justify-center bg-black">
          <iframe
            src={parsedLink.youtubeEmbedUrl}
            title={parsedLink.label}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0 pointer-events-auto"
          />
        </div>
      ) : parsedLink?.type === "youtube" && parsedLink.youtubeThumbnailUrl ? (
        <div className="absolute inset-0 z-0 flex items-center justify-center bg-slate-950">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={parsedLink.youtubeThumbnailUrl}
            alt={parsedLink.label}
            className="h-full w-full object-cover opacity-55 blur-[2px]"
          />
        </div>
      ) : !reel.mediaUrl ? (
        <ReelScene scene={reel.scene} />
      ) : null}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/82 via-black/10 to-black/24" />
      <div className="relative z-10 px-1">
        <div className="h-1 overflow-hidden rounded-lg bg-white/20">
          <span className="block h-full w-2/3 rounded-lg bg-gradient-to-r from-white via-mint to-aqua" />
        </div>
        <div className="mt-2 flex items-center justify-between text-[0.62rem] font-black uppercase tracking-[0.16em] text-white/70">
          <span>{m.zigo.microLesson}</span>
          <span>{mp.afterWatchPoints}</span>
        </div>
      </div>
      <ReelContextOverlay activeFeed={activeFeed} index={index} messages={m} reel={reel} />

      <ReelActionRail
        comments={reel.commentsCount}
        creator={reel.creator}
        initialLiked={reel.isLiked}
        initialLikesCount={reel.likesCount}
        initialSaved={reel.isSaved}
        likes={reel.likes}
        postId={reel.postId}
        isCommentRestricted={Boolean(reel.subscribersOnlyComments && !reel.isOwnCreator && reel.isSubscribersOnlyLocked)}
        restrictedMessage="👑 Bu mikro derse sadece üreticinin aktif aboneleri yorum yapabilir."
      />

      <div className="relative max-w-[18.7rem] space-y-3 pr-12">
        <div className="flex items-center gap-2">
          <Link
            aria-label={`@${reel.creator}`}
            className="tap-scale flex min-w-0 items-center gap-1.5 hover:underline"
            href={reel.creatorId ? `/profile/${reel.creatorId}` : "/profile"}
          >
            <p className="truncate text-sm font-black">@{reel.creator}</p>
            {reel.verified ? <VerifiedBadge className="size-4" /> : null}
            {reel.isSubscribersOnly ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-purple-900/90 px-1.5 py-0.5 text-[0.62rem] font-black text-amber-300 ring-1 ring-amber-400/30 shadow-xs" title="Abonelere Özel">
                👑 Abone
              </span>
            ) : null}
          </Link>
          {reel.creatorId && !reel.isOwnCreator ? (
            <FollowButton
              followingId={reel.creatorId}
              initialFollowing={reel.isFollowingCreator}
              variant="overlay"
            />
          ) : null}
        </div>
        <p className="text-sm leading-5 text-slate-900/90">
          <span className="font-black">{reel.title}.</span> {reel.caption}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <SocialPill tone="glass">{ru.creatorAudio}</SocialPill>
          <span className="rounded-lg bg-slate-100/80 px-3 py-1 text-xs font-black text-slate-700 backdrop-blur">
            {ru.watchForPoints}
          </span>
          {parsedLink && <ReelExternalLinkButton canOpenLink={isSubscriber} parsedLink={parsedLink} />}
        </div>
        <ReelLearningDock messages={m} postId={reel.postId} viewerRole={viewerRole} />
        <div className="text-xs font-black text-slate-900/80">
          <ReelLearningPoints
            areaId={reel.areaId}
            quizId={reel.quizId}
            reelId={reel.postId ?? reel.id}
            requiresPlayback={Boolean(reel.mediaUrl && reel.mediaType === "video")}
          />
        </div>
      </div>
      {index === 0 ? (
        <div className="pointer-events-none absolute bottom-20 left-1/2 z-10 -translate-x-1/2 text-center text-[0.65rem] font-black uppercase tracking-[0.18em] text-slate-900/50">
          {mp.swipeUp}
        </div>
      ) : null}
    </section>
  );
}

function ReelContextOverlay({
  activeFeed,
  index,
  messages,
  reel,
}: {
  activeFeed: "for-you" | "following";
  index: number;
  messages: Messages;
  reel: ReelItem;
}) {
  const mp = messages.microPage;
  return (
    <aside className="hidden">
      <p className="text-[0.56rem] font-black uppercase tracking-[0.16em] text-slate-900/55">{messages.nav.micro}</p>
      <p className="mt-1 truncate text-xs font-black">{activeFeed === "following" ? mp.followingLane : mp.matchFeedLane}</p>
      <div className="mt-3 space-y-2 text-[0.58rem] font-black uppercase tracking-[0.08em] text-slate-900/65">
        <div className="flex items-center justify-between gap-2">
          <span>{mp.creatorLabel}</span>
          <span className="truncate text-slate-900">@{reel.creator}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>{mp.nextLabel}</span>
          <span className="text-mint">+10</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-slate-900/15">
          <span className="block h-full rounded-full bg-gradient-to-r from-mint to-aqua" style={{ width: `${Math.min(92, 34 + index * 18)}%` }} />
        </div>
      </div>
    </aside>
  );
}

function ReelLearningDock({
  messages,
  postId,
  viewerRole,
}: {
  messages: Messages;
  postId?: string;
  viewerRole: UserRole | "guest";
}) {
  const mp = messages.microPage;
  const actions =
    viewerRole === "student"
      ? [
          { href: "/learn", label: mp.dockQuiz, meta: mp.dockPts },
          { href: "/collections", label: mp.dockSave, meta: mp.dockSaved },
          { href: postId ? `/post/${postId}` : "/questions", label: mp.dockAsk, meta: mp.dockQa },
        ]
      : viewerRole === "teacher"
        ? [
            { href: "/create", label: messages.header.create, meta: mp.dockSaved },
            { href: "/collections", label: mp.dockSave, meta: mp.dockSaved },
            { href: "/questions", label: mp.dockAsk, meta: mp.dockQa },
          ]
        : viewerRole === "parent"
          ? [
              { href: "/family", label: messages.profilesPage.familySetup, meta: mp.dockSaved },
              { href: "/collections", label: mp.dockSave, meta: mp.dockSaved },
              { href: "/questions", label: mp.dockAsk, meta: mp.dockQa },
            ]
          : [
              { href: "/auth", label: messages.common.signIn, meta: mp.dockSaved },
              { href: "/collections", label: mp.dockSave, meta: mp.dockSaved },
            ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-2 backdrop-blur">
      <div className="mb-2 flex items-center justify-between px-1 text-[0.65rem] font-black uppercase tracking-[0.1em] text-slate-900/70">
        <span>{mp.watchLoop}</span>
        <span>{mp.verifiedLabel}</span>
      </div>
      <div className="zigo-action-grid text-center text-xs font-black">
        {actions.map((action) => (
          <Link className="zigo-action-chip tap-scale min-h-0 rounded-xl bg-slate-100 px-1.5 py-2 text-slate-900" href={action.href} key={action.label}>
            <span className="block leading-tight">{action.label}</span>
            <span className="mt-0.5 block text-[0.65rem] font-bold leading-tight text-white/70">{action.meta}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ReelFeedTabs({ activeFeed, messages: m }: { activeFeed: "for-you" | "following"; messages: Messages }) {
  const mp = m.microPage;
  return (
    <>
      <Link
        className={`rounded-lg px-4 py-2 ${
          activeFeed === "following" ? "bg-crystal/90 text-white shadow-sm" : "text-white/80 hover:text-white"
        }`}
        href="/micro?feed=following"
      >
        {mp.following}
      </Link>
      <Link
        className={`rounded-lg px-4 py-2 ${
          activeFeed === "for-you" ? "bg-crystal/90 text-white shadow-sm" : "text-white/80 hover:text-white"
        }`}
        href="/micro"
      >
        {mp.forYou}
      </Link>
    </>
  );
}

function ReelsEmptyState({ activeFeed, messages: m }: { activeFeed: "for-you" | "following"; messages: Messages }) {
  const mp = m.microPage;
  const isFollowing = activeFeed === "following";

  return (
    <section className="safe-top flex min-h-dvh flex-col items-center justify-center bg-night px-8 text-center text-white">
      <span className="flex size-20 items-center justify-center rounded-lg border-2 border-white/90 text-white">
        <svg aria-hidden="true" className="ml-1 size-9" fill="currentColor" viewBox="0 0 24 24">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
      <h1 className="zigo-title-lg mt-6 font-black">
        {isFollowing ? mp.noFollowedMicro : mp.noMicroYet}
      </h1>
      <p className="mt-3 max-w-xs text-sm font-semibold leading-6 text-white/65">
        {isFollowing ? mp.followCreatorsHint : mp.noMicroInterests}
      </p>
      <Link
        className="tap-scale mt-6 rounded-lg bg-white px-5 py-3 text-sm font-black text-night"
        href={isFollowing ? "/explore?q=Teachers" : "/onboarding"}
      >
        {isFollowing ? mp.discoverCreators : mp.chooseInterests}
      </Link>
    </section>
  );
}

async function getReels(activeFeed: "for-you" | "following", targetReelId?: string): Promise<ReelItem[]> {
  const m = await getServerMessages();

  if (!hasSupabaseEnv()) {
    if (!allowDemoContent()) return [];
    return buildDemoReels(m.demo).map((reel) => ({
      ...reel,
      id: reel.creator,
      mediaType: "preview",
      verified: true,
      likesCount: Number.parseFloat(reel.likes) * 1000,
      commentsCount: 24,
      isLiked: false,
      isSaved: false,
      isFollowingCreator: false,
      isOwnCreator: false,
    }));
  }

  const demoFallback = allowDemoContent()
    ? buildDemoReels(m.demo).map((reel) => ({
        ...reel,
        id: reel.creator,
        mediaType: "preview" as const,
        verified: true,
        likesCount: Number.parseFloat(reel.likes) * 1000,
        commentsCount: 24,
        isLiked: false,
        isSaved: false,
        isFollowingCreator: false,
        isOwnCreator: false,
      }))
    : [];

  return withSupabaseFallback(async () => {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  let reels =
    activeFeed === "following" && profile
      ? (await getFollowingFeed(supabase, profile.id)).filter((post) => post.is_reel || post.media_type === "video")
      : await getReelFeed(supabase, profile?.id);

  if (targetReelId) {
    const targetIdx = reels.findIndex((r) => r.id === targetReelId);
    if (targetIdx > 0) {
      const [target] = reels.splice(targetIdx, 1);
      if (target) reels = [target, ...reels];
    } else if (targetIdx === -1) {
      const targetPost = await getSocialPostById(supabase, targetReelId, profile?.id);
      if (targetPost) {
        reels = [targetPost, ...reels];
      }
    }
  }

  if (reels.length === 0) return [];

  const followingByReel = await Promise.all(
    reels.map((reel) =>
      profile?.id && reel.author?.id && profile.id !== reel.author.id
        ? isFollowing(supabase, profile.id, reel.author.id)
        : Promise.resolve(false),
    ),
  );

  const visiblePairs = reels
    .map((reel, index) => ({ reel, isFollowingCreator: followingByReel[index] ?? false }))
    .filter(({ reel, isFollowingCreator }) => {
      const isOwn = Boolean(profile?.id && reel.author?.id === profile.id);
      const isFollowersOnly =
        Boolean((reel as unknown as { followers_only?: boolean | null }).followers_only) ||
        reel.target_audience === "followers";
      const isStudentOrParent = reel.author?.role === "student" || reel.author?.role === "parent";
      if ((isFollowersOnly || isStudentOrParent) && !isOwn && !isFollowingCreator) {
        return false;
      }
      return true;
    });

  reels = visiblePairs.map((item) => item.reel);
  const visibleFollowing = visiblePairs.map((item) => item.isFollowingCreator);
  if (reels.length === 0) return [];

  const subscribedCreatorMap = new Map<string, boolean>();
  if (profile?.id) {
    const creatorIds = Array.from(new Set(reels.map((r) => r.author?.id).filter(Boolean))) as string[];
    await Promise.all(
      creatorIds.map(async (cid) => {
        const isSub = await checkIsUserSubscribedToCreator(supabase, cid, profile.id);
        subscribedCreatorMap.set(cid, isSub);
      }),
    );
  }

  return reels.map((reel, index) => toReelItem(reel, index, m.actions.zigoCreator, m.microPage.newReelFallback, {
    isFollowingCreator: visibleFollowing[index] ?? false,
    viewerId: profile?.id,
    isSubscribedToCreator: reel.author?.id ? (subscribedCreatorMap.get(reel.author.id) ?? false) : false,
  }));
  }, demoFallback, []);
}

function toReelItem(
  reel: SocialFeedPost,
  index: number,
  creatorFallback: string,
  newReelFallback: string,
  context: { isFollowingCreator: boolean; viewerId?: string; isSubscribedToCreator?: boolean } = { isFollowingCreator: false },
): ReelItem {
  const creatorName = reel.author?.full_name ?? creatorFallback;
  const isOwnCreator = Boolean(context.viewerId && reel.author?.id === context.viewerId);
  const isSubscribersOnly = Boolean(reel.subscribers_only ?? (reel as unknown as { subscribers_only?: boolean }).subscribers_only);
  const isSubscribersOnlyLocked = isSubscribersOnly && !context.isSubscribedToCreator && !isOwnCreator;

  return {
    id: reel.id,
    postId: reel.id,
    creator: creatorName.toLowerCase().replaceAll(" ", ""),
    creatorId: reel.author?.id,
    creatorAvatar: reel.author?.avatar_url,
    title: isSubscribersOnlyLocked
      ? (reel.teaser_text || "👑 Abonelere Özel Kısa Ders")
      : (reel.caption.split(".")[0] || newReelFallback),
    caption: isSubscribersOnlyLocked
      ? (reel.teaser_text || "👑 Bu kısa ders yalnızca abonelere özeldir.")
      : reel.caption,
    color:
      index % 3 === 0
        ? "from-violet-600 via-fuchsia-500 to-rose-400"
        : index % 3 === 1
          ? "from-emerald-500 via-teal-500 to-cyan-500"
          : "from-amber-400 via-orange-500 to-rose-500",
    likes: new Intl.NumberFormat("en-US").format(reel.likes_count),
    likesCount: reel.likes_count,
    commentsCount: reel.comments_count,
    isLiked: reel.is_liked,
    isSaved: reel.is_saved,
    isFollowingCreator: context.isFollowingCreator,
    isOwnCreator,
    mediaUrl: isSubscribersOnlyLocked ? null : reel.media_url,
    mediaType: reel.media_type,
    externalUrl: isSubscribersOnlyLocked ? null : (reel.external_url ?? null),
    areaId: reel.area_id,
    quizId: reel.quiz_id,
    scene: index % 3 === 0 ? "math" : index % 3 === 1 ? "science" : "coding",
    verified: Boolean(reel.author?.is_verified),
    isSubscribersOnly,
    isSubscribersOnlyLocked,
    subscribersOnlyComments: Boolean(reel.subscribers_only_comments),
    creatorSubscriptionPrice: reel.creator_subscription_price ?? 99,
    teaserText: reel.teaser_text,
  };
}

function ReelScene({ scene }: { scene: ReelItem["scene"] }) {
  return <SocialMediaScene scene={scene} />;
}
