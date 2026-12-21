"use client";

import Link from "next/link";
import { useState } from "react";

import { DismissibleFeedPost } from "@/components/dismissible-feed-post";
import { ExternalLinkCard } from "@/components/external-link-card";
import { FollowButton } from "@/components/follow-button";
import { SocialPostActions } from "@/components/social-post-actions";
import { SocialAvatar } from "@/components/social-primitives";
import { useFeedPostState } from "@/hooks/use-feed-post-state";
import { formatFeedTimestamp } from "@/lib/format-time";
import type { Messages } from "@/lib/i18n/server";
type UserRole = string;

import type { DisplayPost, DisplaySuggestedCreator } from "./data";
import { FeedMediaViewer } from "./feed-media-viewer";
import { FeedPostHeader } from "./feed-post-header";

type FeedCardVariant = "classic" | "magazine" | "flashcard" | "micro" | "compact" | "hero";

const FLASHCARD_PALETTES = [
  {
    article: "bg-gradient-to-b from-violet-50/90 via-white to-white border-violet-200/80",
    badge: "bg-violet-600 text-white",
    label: "Hızlı Not",
    accent: "text-violet-700",
  },
  {
    article: "bg-gradient-to-b from-emerald-50/90 via-white to-white border-emerald-200/80",
    badge: "bg-emerald-600 text-white",
    label: "Konu Özeti",
    accent: "text-emerald-700",
  },
  {
    article: "bg-gradient-to-b from-amber-50/90 via-white to-white border-amber-200/80",
    badge: "bg-amber-500 text-white",
    label: "Sınav İpucu",
    accent: "text-amber-700",
  },
  {
    article: "bg-gradient-to-b from-sky-50/90 via-white to-white border-sky-200/80",
    badge: "bg-sky-600 text-white",
    label: "Altın Kural",
    accent: "text-sky-700",
  },
] as const;

function hashPostKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function resolveCardVariant(post: DisplayPost, postKey: string, isHero: boolean): FeedCardVariant {
  if (isHero) return "hero";
  if (post.mediaType === "video") return "micro";
  if (post.mediaType === "carousel") return "magazine";
  const bucket = hashPostKey(postKey) % 10;
  if (bucket <= 1) return "magazine";
  if (bucket <= 4) return "flashcard";
  if (bucket <= 6) return "compact";
  if (bucket === 7) return "micro";
  return "classic";
}

export function FeedPostCard({
  post,
  teacherBadges,
  priorityMedia = false,
  enterDelayMs = 0,
  isHero = false,
}: {
  post: DisplayPost;
  teacherBadges: { verifiedTeacher: string; moreAreas: string };
  feedExtras?: Messages["feedExtras"];
  feedEnhancements?: Messages["feedEnhancements"];
  priorityMedia?: boolean;
  viewerRole?: UserRole | "guest" | null;
  enterDelayMs?: number;
  fullHeight?: boolean;
  isHero?: boolean;
}) {
  const postKey = post.postId ?? post.handle;
  const { containerStyle } = useFeedPostState(enterDelayMs);
  const variant = resolveCardVariant(post, postKey, isHero);
  const palette = FLASHCARD_PALETTES[hashPostKey(postKey) % FLASHCARD_PALETTES.length];
  const hasMedia = Boolean(post.mediaUrl || !post.externalUrl);
  const displayHeadline = post.caption ? post.caption.split(/[.!?\n]/)[0]?.slice(0, 72) : "";

  if (variant === "compact" && hasMedia) {
    return (
      <DismissibleFeedPost postKey={postKey}>
        <article
          className="zigo-feed-card zigo-feed-card-enter relative mb-0 md:mb-5 bg-white border-b md:border border-slate-200/80 md:rounded-2xl md:overflow-hidden md:shadow-sm"
          style={containerStyle}
        >
          <FeedPostHeader post={post} postKey={postKey} teacherBadges={teacherBadges} theme="light" />
          <div className="px-4 pb-3 flex flex-col sm:flex-row gap-3.5 items-stretch">
            <div className="relative w-full sm:w-44 aspect-[16/10] sm:aspect-square shrink-0 rounded-xl overflow-hidden bg-slate-50 border border-slate-100 shadow-xs">
              <FeedMediaViewer post={post} priorityMedia={priorityMedia} />
            </div>
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-slate-600">
                  Dergi Özeti
                </span>
                {displayHeadline && (
                  <Link
                    href={post.postId ? `/post/${post.postId}` : "/micro"}
                    className="block text-[0.98rem] font-extrabold leading-snug text-slate-900 hover:text-crystal transition-colors line-clamp-2"
                  >
                    {displayHeadline}
                  </Link>
                )}
                <p className="text-[0.83rem] leading-relaxed text-slate-600 line-clamp-3">
                  {post.caption}
                </p>
              </div>
              {post.externalUrl && (
                <ExternalLinkCard
                  url={post.externalUrl}
                  sponsoredLabel={post.sponsoredLabel}
                  isSponsored={Boolean(post.isSponsoredActive || post.showSponsored)}
                  canOpenLink={post.canOpenExternalLink}
                />
              )}
              <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                <SocialPostActions
                  initialComments={post.comments}
                  initialLikes={post.likes}
                  initialShares={post.shares}
                  initialLiked={post.isLiked}
                  initialSaved={post.isSaved}
                  postId={post.postId}
                  isCommentRestricted={post.followersOnlyComments && !post.isFollowingCreator && !post.isOwner}
                  variant="compact"
                  theme="light"
                />
                <p className="text-[0.64rem] font-bold uppercase tracking-wider text-slate-400 shrink-0">
                  {formatFeedTimestamp(post.createdAt)}
                </p>
              </div>
            </div>
          </div>
        </article>
      </DismissibleFeedPost>
    );
  }

  if (variant === "flashcard") {
    return (
      <DismissibleFeedPost postKey={postKey}>
        <article
          className={`zigo-feed-card zigo-feed-card-enter relative mb-0 md:mb-5 pb-3.5 border-b md:border md:rounded-3xl md:overflow-hidden md:shadow-sm ${palette.article}`}
          style={containerStyle}
        >
          <FeedPostHeader post={post} postKey={postKey} teacherBadges={teacherBadges} theme="light" />
          <div className="px-4 pb-2 flex items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider shadow-xs ${palette.badge}`}>
              {palette.label}
            </span>
            {post.area && (
              <span className={`text-[0.7rem] font-bold ${palette.accent} truncate`}>
                {post.area}
              </span>
            )}
          </div>
          {hasMedia && (
            <div className="px-4">
              <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-white border border-white/80 shadow-md">
                <FeedMediaViewer post={post} priorityMedia={priorityMedia} />
              </div>
            </div>
          )}
          {displayHeadline && (
            <div className="px-4 mt-3">
              <Link
                href={post.postId ? `/post/${post.postId}` : "/micro"}
                className="block text-[1rem] font-black leading-snug text-slate-900 hover:text-crystal transition-colors line-clamp-2"
              >
                {displayHeadline}
              </Link>
            </div>
          )}
          <div className="mt-1">
            <ExpandableCaption caption={post.caption} handle={post.handle} theme="light" />
          </div>
          {post.externalUrl && (
            <div className="px-4 mt-2">
              <ExternalLinkCard
                url={post.externalUrl}
                sponsoredLabel={post.sponsoredLabel}
                isSponsored={Boolean(post.isSponsoredActive || post.showSponsored)}
                canOpenLink={post.canOpenExternalLink}
              />
            </div>
          )}
          <div className="px-4 mt-2.5 pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2">
            <SocialPostActions
              initialComments={post.comments}
              initialLikes={post.likes}
              initialShares={post.shares}
              initialLiked={post.isLiked}
              initialSaved={post.isSaved}
              postId={post.postId}
              isCommentRestricted={post.followersOnlyComments && !post.isFollowingCreator && !post.isOwner}
              variant="compact"
              theme="light"
            />
            <p className="text-[0.65rem] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              {formatFeedTimestamp(post.createdAt)}
            </p>
          </div>
        </article>
      </DismissibleFeedPost>
    );
  }

  const mediaWrapperClass =
    variant === "hero"
      ? "relative aspect-[4/3] w-full bg-slate-900 border-y border-slate-100 rounded-t-2xl shadow-xl overflow-hidden"
      : variant === "magazine"
        ? "relative aspect-[16/10] w-full bg-slate-900 overflow-hidden"
        : variant === "micro"
          ? "relative mx-4 aspect-[4/5] rounded-2xl bg-slate-900 border border-slate-200/60 shadow-md overflow-hidden"
          : "relative aspect-square w-full bg-slate-50 border-y border-slate-100 overflow-hidden";

  return (
    <DismissibleFeedPost postKey={postKey}>
      <article
        className={`zigo-feed-card zigo-feed-card-enter relative mb-0 md:mb-5 bg-white pb-3 border-b md:border md:overflow-hidden md:shadow-sm ${
          variant === "magazine"
            ? "border-slate-200/90 md:rounded-3xl md:shadow-md"
            : "border-slate-200/70 md:rounded-2xl"
        }`}
        style={containerStyle}
      >
        <FeedPostHeader post={post} postKey={postKey} teacherBadges={teacherBadges} theme="light" />
        {hasMedia && (
          <div className={mediaWrapperClass}>
            <FeedMediaViewer post={post} priorityMedia={priorityMedia} />
            {(variant === "hero" || variant === "magazine") && (displayHeadline || post.caption) && (
              <div className="absolute bottom-0 left-0 right-0 p-4 pt-12 bg-gradient-to-t from-black/85 via-black/40 to-transparent text-white pointer-events-none">
                {variant === "magazine" && (
                  <span className="mb-1.5 inline-flex items-center rounded-full bg-white/20 backdrop-blur-md border border-white/25 px-2.5 py-0.5 text-[0.62rem] font-black uppercase tracking-wider text-white">
                    {post.mediaType === "carousel" ? "Slayt Seri" : "Öne Çıkan"}
                  </span>
                )}
                <p className="text-lg font-black leading-snug line-clamp-2 drop-shadow-sm">
                  {displayHeadline || post.caption}
                </p>
              </div>
            )}
            {variant === "micro" && (
              <div className="absolute top-3 left-3 pointer-events-none">
                <span className="inline-flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 px-2.5 py-1 text-[0.62rem] font-black uppercase tracking-wider text-white">
                  {post.mediaType === "video" ? "Mikro Ders" : "Kısa Bakış"}
                </span>
              </div>
            )}
          </div>
        )}
        <div className="px-4 mt-3 space-y-2">
          <SocialPostActions 
            initialComments={post.comments} 
            initialLikes={post.likes} 
            initialShares={post.shares} 
            initialLiked={post.isLiked} 
            initialSaved={post.isSaved} 
            postId={post.postId} 
            isCommentRestricted={post.followersOnlyComments && !post.isFollowingCreator && !post.isOwner}
            variant="compact" 
            theme="light" 
          />
        </div>
        <div className="mt-2">
          <ExpandableCaption caption={post.caption} handle={post.handle} theme="light" />
        </div>
        {post.externalUrl && (
          <div className="px-4 mt-3">
            <ExternalLinkCard
              url={post.externalUrl}
              sponsoredLabel={post.sponsoredLabel}
              isSponsored={Boolean(post.isSponsoredActive || post.showSponsored)}
              canOpenLink={post.canOpenExternalLink}
            />
          </div>
        )}
        <div className="px-4 mt-0.5">
          <p className="text-[0.68rem] font-bold uppercase tracking-wider text-slate-400">
            {formatFeedTimestamp(post.createdAt)}
          </p>
        </div>
      </article>
    </DismissibleFeedPost>
  );
}

function ExpandableCaption({ caption, handle, theme = "dark" }: { caption?: string | null; handle?: string; theme?: "dark" | "light" }) {
  const [expanded, setExpanded] = useState(false);
  
  if (!caption) return null;

  const isDark = theme === "dark";
  const bgClass = isDark ? "bg-black/60 text-white shadow-lg" : "bg-white text-night";
  const clampedTextClass = isDark ? "text-white/90" : "text-slate-800";
  const readMoreClass = isDark ? "text-white/60 hover:text-white" : "text-slate-500 hover:text-slate-800";

  return (
    <div 
      className="pointer-events-auto px-4 pb-2"
      onClick={() => setExpanded(!expanded)}
    >
      <div className={`cursor-pointer text-[0.85rem] transition-all duration-200 ${
        expanded 
          ? `max-h-[50vh] overflow-y-auto ${isDark ? 'rounded-xl p-3.5 backdrop-blur-md' : ''} ${bgClass}` 
          : `line-clamp-2 ${clampedTextClass} ${isDark ? 'drop-shadow-md' : ''}`
      }`}>
        {handle && <span className="font-bold mr-1.5">{handle}</span>}
        {caption}
      </div>
      {!expanded && caption.length > 50 ? (
        <span className={`mt-0.5 cursor-pointer text-xs font-bold drop-shadow-sm transition-colors ${readMoreClass}`}>
          ... devamı
        </span>
      ) : null}
    </div>
  );
}

export function CreatorRail({
  creators,
  label,
  seeAll,
}: {
  creators: DisplaySuggestedCreator[];
  label: string;
  seeAll: string;
}) {
  return (
    <section className="px-4 py-4 bg-white border-b border-slate-100">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-zigo-body font-bold text-slate-900">{label}</p>
        <Link className="text-zigo-caption font-bold text-crystal" href="/explore?format=teachers">
          {seeAll}
        </Link>
      </div>
      <div className="no-scrollbar flex gap-3 overflow-x-auto">
        {creators.map((creator) => (
          <article className="min-w-28 text-center" key={creator.id ?? creator.handle}>
            <Link className="tap-scale block" href={creator.href}>
              <SocialAvatar className="mx-auto size-16" label={creator.name} />
              <p className="zigo-fit-text mt-2 text-zigo-caption font-bold text-slate-900">{creator.handle}</p>
              <p className="zigo-fit-text mt-0.5 text-zigo-meta text-slate-500">{creator.area}</p>
            </Link>
            <div className="mt-2 flex justify-center">
              <FollowButton
                followingId={creator.id}
                initialFollowing={creator.isFollowing}
                variant="compact"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function FollowingStarter({
  creators,
  _messages,
}: {
  creators: DisplaySuggestedCreator[];
  _messages: Messages;
}) {
  return (
    <section className="zigo-empty-hero px-6 py-16 text-center bg-white border-b border-zinc-200 relative overflow-hidden">
      <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-zinc-50 border border-zinc-100 rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 h-40 bg-zinc-50 border border-zinc-100 rounded-full pointer-events-none" />

      <span className="relative mx-auto flex size-14 items-center justify-center rounded-none bg-black text-2xl font-black text-white shadow-sharp">
        <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
        </svg>
      </span>
      
      <h2 className="zigo-section-title mt-6 text-black text-2xl tracking-tight">Akışın Şimdilik Boş</h2>
      <p className="mx-auto mt-2 max-w-sm text-[0.95rem] leading-relaxed text-zinc-500 tracking-tight">
        Zigo'da en iyi içeriklere ulaşmak için öğretmenleri, öğrencileri ve çalışma arkadaşlarını takip etmeye başla.
      </p>
      
      <Link 
        className="group relative mt-8 inline-flex items-center justify-center rounded-sm bg-black px-8 py-3.5 text-sm font-bold text-white shadow-sharp transition-all hover:-translate-y-0.5 hover:bg-[#0047FF] active:translate-y-px" 
        href="/explore?format=teachers"
      >
        <span className="relative flex items-center gap-2 tracking-widest uppercase text-[0.75rem]">
          Kullanıcıları Keşfet 
          <svg className="size-4 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        </span>
      </Link>
      
      <div className="relative mt-12 border-t border-zinc-100 pt-6">
        <p className="text-[0.65rem] font-bold text-zinc-400 uppercase tracking-[0.1em] mb-4">Önerilen Öğretmenler</p>
        <div className="no-scrollbar flex gap-4 overflow-x-auto pb-4 snap-x text-left px-1">
          {creators.map((creator) => (
            <article className="snap-start shrink-0 w-36 rounded-sm border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-sharp" key={creator.id ?? creator.handle}>
              <Link className="tap-scale block" href={creator.href}>
                <SocialAvatar className="size-14 mx-auto mb-3" label={creator.name} ring={false} />
                <p className="zigo-fit-text text-center text-[0.8rem] font-bold text-black truncate tracking-tight">@{creator.handle}</p>
                <p className="mt-1 text-center text-[0.65rem] font-medium text-zinc-500 truncate">{creator.area}</p>
              </Link>
              <div className="mt-4 flex justify-center">
                <FollowButton followingId={creator.id} initialFollowing={creator.isFollowing} variant="compact" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ForYouStarter({ _messages }: { _messages: Messages }) {
  return (
    <section className="zigo-empty-hero px-6 py-12 text-center">
      <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-crystal to-berry text-2xl font-black text-white shadow-lg shadow-crystal/25">
        Z
      </span>
      <h2 className="zigo-section-title mt-5 text-night">Takip Etmeye Başla</h2>
      <p className="mx-auto mt-2 max-w-72 text-zigo-body leading-relaxed text-slate-600">Akışın, takip ettiğin öğretmenlerin ve arkadaşlarının paylaşımlarıyla şekillenir.</p>
      <Link className="tap-scale zigo-cta mt-5 inline-flex rounded-xl px-5 py-2.5 text-zigo-body font-bold text-white" href="/explore?format=teachers">
        Kullanıcıları Keşfet
      </Link>
    </section>
  );
}
