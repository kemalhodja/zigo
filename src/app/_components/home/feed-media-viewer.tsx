import { CreatorSubscriptionModal } from "@/components/creator-subscription-modal";
import { DoubleTapLikeLink } from "@/components/double-tap-like-link";
import { FollowButton } from "@/components/follow-button";
import { SocialMediaFrame } from "@/components/social-media-frame";

import type { DisplayPost } from "./data";

export function FeedMediaViewer({
  post,
  priorityMedia = false,
}: {
  post: DisplayPost;
  priorityMedia?: boolean;
}) {
  let parsedMediaUrls: string[] | undefined = undefined;
  let singleMediaUrl: string | null | undefined = post.mediaUrl;

  if (post.mediaUrl && post.mediaUrl.trim().startsWith("[")) {
    try {
      const parsed = JSON.parse(post.mediaUrl);
      if (Array.isArray(parsed) && parsed.length > 0) {
        if (post.mediaType === "carousel" || parsed.length > 1) {
          parsedMediaUrls = parsed;
          singleMediaUrl = undefined;
        } else {
          singleMediaUrl = parsed[0];
        }
      }
    } catch {
      console.warn("Failed to parse carousel mediaUrl", post.mediaUrl);
    }
  }

  if (post.isSubscribersOnlyLocked) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-purple-950/80 via-slate-950/90 to-purple-950/80 backdrop-blur-2xl p-6 text-center shadow-inner">
        <div className="relative mb-3 flex size-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-purple-600 via-fuchsia-600 to-amber-400 text-4xl shadow-xl ring-4 ring-white/10 animate-pulse">
          👑
        </div>
        <span className="rounded-full bg-purple-500/20 border border-purple-400/30 px-3 py-1 text-[0.68rem] font-black uppercase tracking-wider text-purple-200">
          Abonelere Özel İçerik
        </span>
        <p className="mt-3 text-base font-black text-white drop-shadow-md max-w-xs">
          {post.teaserText ? post.teaserText : "Özel Ders & Soru Notları"}
        </p>
        <p className="mt-1.5 text-xs font-medium text-purple-200/90 max-w-[260px] leading-relaxed drop-shadow-sm">
          Bu içeriğin tamamına erişmek ve @{post.authorName || "üreticiyi"} desteklemek için abone olun.
        </p>
        {post.authorId && (
          <div className="mt-5">
            <CreatorSubscriptionModal
              creatorId={post.authorId}
              creatorName={post.authorName || "Öğretmen"}
              creatorAvatar={post.avatarUrl}
              creatorRole={post.authorRole}
              initialPrice={post.creatorSubscriptionPrice ?? 99}
              triggerButton={
                <button
                  type="button"
                  className="tap-scale flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-fuchsia-500 to-amber-400 px-5 py-2.5 text-xs font-black text-white shadow-lg shadow-purple-500/30 hover:brightness-110 active:scale-95 transition"
                >
                  <span>👑</span>
                  <span>Abone Ol · ₺{post.creatorSubscriptionPrice ?? 99}/ay</span>
                </button>
              }
            />
          </div>
        )}
      </div>
    );
  }

  if (post.isFollowersOnlyLocked) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900/10 backdrop-blur-3xl p-6 text-center shadow-inner">
        <div className="flex size-16 items-center justify-center rounded-full bg-white/20 text-3xl shadow-sm backdrop-blur-md">
          🔒
        </div>
        <p className="mt-4 text-sm font-black text-slate-800 drop-shadow-sm">
          {post.teaserText ? post.teaserText : "Sadece Takipçilere Özel"}
        </p>
        <p className="mt-2 text-xs font-bold text-slate-600 max-w-[250px] leading-relaxed drop-shadow-sm">
          Bu içeriği görmek için {post.authorName || "bu hocayı"} takip edin.
        </p>
        {post.authorId && (
          <div className="mt-5 w-40">
            <FollowButton followingId={post.authorId} sourcePostId={post.postId} />
          </div>
        )}
      </div>
    );
  }

  const isVideo =
    post.mediaType === "video" ||
    Boolean(
      singleMediaUrl &&
        (singleMediaUrl.includes(".mp4") ||
          singleMediaUrl.includes(".webm") ||
          singleMediaUrl.includes(".mov") ||
          singleMediaUrl.includes(".m4v")),
    );

  return (
    <DoubleTapLikeLink
      className="flex h-full w-full items-center justify-center"
      href={post.postId ? `/post/${post.postId}` : "/micro"}
      initialLiked={post.isLiked}
      postId={post.postId}
      disableNavigation={Boolean(isVideo)}
    >
      <SocialMediaFrame
        alt={post.caption.slice(0, 80)}
        className="zigo-media h-full w-full"
        gradient={post.gradient}
        mediaType={post.mediaType}
        mediaUrl={singleMediaUrl}
        mediaUrls={parsedMediaUrls}
        priority={priorityMedia}
        scene={post.scene}
        objectFit="cover"
        externalUrl={post.externalUrl}
        canOpenExternalLink={post.canOpenExternalLink}
      />
    </DoubleTapLikeLink>
  );
}
