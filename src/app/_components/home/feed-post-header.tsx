import Link from "next/link";

import { FollowButton } from "@/components/follow-button";
import { PostOptionsButton } from "@/components/post-options-button";
import { SocialAvatar } from "@/components/social-primitives";

import type { DisplayPost } from "./data";

const ROLE_IDENTITY: Record<string, { label: string; ring: string; pill: string }> = {
  teacher: {
    label: "Branş Öğretmeni",
    ring: "ring-2 ring-sky-400/80 ring-offset-1",
    pill: "bg-sky-50 text-sky-700 border-sky-200/80",
  },
  education_institution: {
    label: "Eğitim Kurumu",
    ring: "ring-2 ring-emerald-500/80 ring-offset-1",
    pill: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
  education_platform: {
    label: "Eğitim Platformu",
    ring: "ring-2 ring-violet-500/80 ring-offset-1",
    pill: "bg-violet-50 text-violet-700 border-violet-200/80",
  },
  publisher: {
    label: "Yayınevi",
    ring: "ring-2 ring-amber-500/80 ring-offset-1",
    pill: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  parent: {
    label: "Veli",
    ring: "ring-2 ring-rose-400/80 ring-offset-1",
    pill: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  student: {
    label: "Zigo Plus Öğrenci",
    ring: "ring-2 ring-indigo-400/80 ring-offset-1",
    pill: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  },
};

export function FeedPostHeader({
  post,
  postKey,
  theme = "dark",
}: {
  post: DisplayPost;
  postKey: string;
  teacherBadges?: { verifiedTeacher: string; moreAreas: string };
  theme?: "dark" | "light";
}) {
  const isDark = theme === "dark";
  const textColorClass = isDark ? "text-white shadow-black/20 text-shadow-sm" : "text-night";
  const identity = ROLE_IDENTITY[post.authorRole ?? "teacher"] ?? ROLE_IDENTITY.teacher;

  return (
    <div className="flex items-center justify-between px-4 py-3">
      <Link className="flex min-w-0 flex-1 items-center gap-3" href={post.authorId ? `/profile/${post.authorId}` : "/profile"}>
        <SocialAvatar className={`size-9 ${identity.ring}`} label={post.authorName} imageUrl={post.avatarUrl} />
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1">
              <p className={`truncate text-[0.95rem] font-bold ${textColorClass}`}>
                {post.handle}
                {post.coAuthorName ? ` & ${post.coAuthorName.toLowerCase().replaceAll(" ", "")}` : ""}
              </p>
              {post.verified && (
                <svg aria-hidden="true" className="size-4 shrink-0 text-sky-500" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.1 14.8l-4.2-4.2 1.4-1.4 2.8 2.8 6.4-6.4 1.4 1.4-7.8 7.8z" />
                </svg>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide ${isDark ? "bg-white/15 text-white border-white/20" : identity.pill}`}>
                {identity.label}
              </span>
              {post.area && (
                <span className={`truncate max-w-[140px] text-[10px] font-semibold ${isDark ? "text-white/75" : "text-slate-500"}`}>
                  · {post.area}
                </span>
              )}
            </div>
            {Boolean(post.showSponsored || post.isSponsoredActive) && (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-black tracking-wider text-amber-600 border border-amber-500/20">
                <span className="inline-block size-1.5 rounded-full bg-amber-500 animate-pulse" />
                {post.sponsoredDisclosure || "Sponsorlu Reklam"}
              </span>
            )}
            {post.isFollowersOnly && (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-600">
                <svg aria-hidden="true" className="size-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 2a4 4 0 00-4 4v1H5a1 1 0 00-.994.89l-1 9A1 1 0 004 18h12a1 1 0 00.994-1.11l-1-9A1 1 0 0015 7h-1V6a4 4 0 00-4-4zm2 5V6a2 2 0 10-4 0v1h4zm-5.836 2l.778 7h6.116l.778-7H6.164z" clipRule="evenodd" />
                </svg>
                Sadece Takipçiler
              </span>
            )}
          </div>
      </Link>
      <div className="flex shrink-0 items-center gap-3">
        {!post.isOwner && post.authorId && (
          <div className="w-24">
            <FollowButton
              followingId={post.authorId}
              initialFollowing={post.isFollowingCreator}
              variant="compact"
            />
          </div>
        )}
        <PostOptionsButton
          initialAreaId={post.areaId}
          initialCaption={post.caption}
          initialLocationName={post.locationName ?? undefined}
          initialExternalUrl={post.externalUrl ?? undefined}
          initialSaved={post.isSaved}
          isOwner={post.isOwner}
          postId={post.postId}
          postKey={postKey}
        />
      </div>
    </div>
  );
}
