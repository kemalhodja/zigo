"use client";

import Image from "next/image";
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

function hashPostKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function resolveMediaAspectClass(post: DisplayPost, postKey: string, isHero: boolean): string {
  if (isHero) return "relative aspect-[4/3] w-full bg-slate-50 overflow-hidden";
  if (post.mediaType === "video") return "relative aspect-[4/5] w-full bg-slate-50 overflow-hidden";
  const bucket = hashPostKey(postKey) % 3;
  if (bucket === 0) return "relative aspect-[4/5] w-full bg-slate-50 overflow-hidden";
  if (bucket === 1) return "relative aspect-[5/4] w-full bg-slate-50 overflow-hidden";
  return "relative aspect-square w-full bg-slate-50 overflow-hidden";
}

const NOTE_TINTS = [
  "bg-sky-50/70 border-sky-100",
  "bg-emerald-50/70 border-emerald-100",
  "bg-amber-50/70 border-amber-100",
  "bg-violet-50/70 border-violet-100",
] as const;

type FeedLayoutMode = "collage" | "note" | "tip" | "photo";

function parseCarouselUrls(mediaUrl?: string | null): string[] {
  if (!mediaUrl || !mediaUrl.trim().startsWith("[")) return [];
  try {
    const parsed = JSON.parse(mediaUrl);
    return Array.isArray(parsed)
      ? parsed.filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function resolveLayoutMode(post: DisplayPost, postKey: string, isHero: boolean, carouselUrls: string[]): FeedLayoutMode {
  if (isHero || post.mediaType === "video") return "photo";
  if (carouselUrls.length >= 2) return "collage";
  const bucket = hashPostKey(postKey) % 10;
  if (bucket <= 2) return "note";
  if (bucket <= 4) return "tip";
  return "photo";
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
  const carouselUrls = parseCarouselUrls(post.mediaUrl);
  const layoutMode = resolveLayoutMode(post, postKey, isHero, carouselUrls);
  const hasMedia = Boolean(post.mediaUrl || !post.externalUrl);
  const mediaWrapperClass = resolveMediaAspectClass(post, postKey, isHero);
  const noteTint = NOTE_TINTS[hashPostKey(postKey) % NOTE_TINTS.length];
  const headline = post.caption ? post.caption.split(/[.!?\n]/)[0]?.slice(0, 90) : "";

  return (
    <DismissibleFeedPost postKey={postKey}>
      <article
        className="zigo-feed-card zigo-feed-card-enter relative mb-0 md:mb-5 bg-white pb-3 border-b md:border border-slate-200/70 md:rounded-2xl md:overflow-hidden md:shadow-sm"
        style={containerStyle}
      >
        <FeedPostHeader post={post} postKey={postKey} teacherBadges={teacherBadges} theme="light" />

        {layoutMode === "note" && (
          <Link
            href={post.postId ? `/post/${post.postId}` : "/micro"}
            className={`mx-4 mb-2 block rounded-2xl border p-5 transition-colors hover:brightness-[0.98] ${noteTint}`}
          >
            {headline && (
              <p className="text-[1.05rem] font-extrabold leading-snug text-slate-900">
                {headline}
              </p>
            )}
            {post.caption && post.caption.length > (headline?.length ?? 0) + 4 && (
              <p className="mt-2 text-[0.88rem] leading-relaxed text-slate-700 line-clamp-4">
                {post.caption}
              </p>
            )}
          </Link>
        )}

        {layoutMode === "tip" && post.caption && (
          <div className="px-4 pb-2.5">
            <p className="text-[0.95rem] font-semibold leading-relaxed text-slate-900 line-clamp-3">
              {post.caption}
            </p>
          </div>
        )}

        {layoutMode === "collage" && carouselUrls.length >= 2 && (
          <Link
            href={post.postId ? `/post/${post.postId}` : "/micro"}
            className={`grid gap-0.5 w-full bg-white overflow-hidden ${
              carouselUrls.length >= 3 ? "grid-cols-3 aspect-[16/10]" : "grid-cols-2 aspect-[16/10]"
            }`}
          >
            {carouselUrls.slice(0, 3).map((url, idx) => (
              <div
                key={`${postKey}-col-${idx}`}
                className={`relative bg-slate-50 overflow-hidden ${
                  carouselUrls.length >= 3 && idx === 0 ? "col-span-2 row-span-1" : ""
                }`}
              >
                <Image
                  src={url}
                  alt={post.caption.slice(0, 60) || "Zigo"}
                  fill
                  sizes="(max-width: 768px) 50vw, 320px"
                  className="object-cover"
                  priority={priorityMedia && idx === 0}
                />
              </div>
            ))}
          </Link>
        )}

        {(layoutMode === "photo" || layoutMode === "tip") && hasMedia && (
          <div className={mediaWrapperClass}>
            <FeedMediaViewer post={post} priorityMedia={priorityMedia} />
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

        {layoutMode !== "note" && layoutMode !== "tip" && (
          <div className="mt-2">
            <ExpandableCaption caption={post.caption} handle={post.handle} theme="light" />
          </div>
        )}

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
        <div className="px-4 mt-1">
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
