"use client";

import type { Messages } from "@/lib/i18n/server";
type UserRole = string;

import type { DisplayPost, DisplaySuggestedCreator } from "./data";
import { CreatorRail, FeedPostCard, FollowingStarter } from "./match-feed";

export function VirtualFeedClient({
  posts,
  suggestedCreators,
  messages,
  teacherBadges,
  viewerRole,
}: {
  posts: DisplayPost[];
  suggestedCreators: DisplaySuggestedCreator[];
  messages: Messages;
  teacherBadges: { verifiedTeacher: string; moreAreas: string };
  viewerRole?: UserRole | "guest" | null;
}) {
  if (posts.length === 0) {
    return <FollowingStarter creators={suggestedCreators} _messages={messages} />;
  }

  return (
    <div className="flex flex-col w-full" style={{ overflowAnchor: "none" }}>
      {posts.map((post, index) => {
        const isRailSlot = index === 3;
        const isHero = index === 0;

        return (
          <div key={post.postId ?? `${post.handle}-${index}`} className="w-full">
            <FeedPostCard
              enterDelayMs={Math.min(index, 4) * 45}
              feedEnhancements={messages.feedEnhancements}
              feedExtras={messages.feedExtras}
              post={post}
              priorityMedia={index === 0}
              teacherBadges={teacherBadges}
              viewerRole={viewerRole}
              isHero={isHero}
            />
            {isRailSlot ? (
              <CreatorRail
                creators={suggestedCreators}
                label={messages.feed.suggested}
                seeAll={messages.common.seeAll}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
