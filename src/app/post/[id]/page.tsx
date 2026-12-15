import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";

import { toDisplayPost } from "@/app/_components/home/data";
import { FeedPostCard } from "@/app/_components/home/match-feed";
import { BackButton } from "@/components/back-button";
import { ExploreFeedViewer } from "@/components/explore-feed-viewer";
import Link from "next/link";
import { hasSupabaseEnv } from "@/lib/config";
import { checkIsUserSubscribedToCreator } from "@/lib/domain/creator-subscription";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { isIndexablePost, NOINDEX } from "@/lib/domain/seo-indexing";
import { getSocialPostById, isFollowing,searchSocialPosts } from "@/lib/domain/social";
import { getServerMessages } from "@/lib/i18n/server";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type PostDetailPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ feed?: string }>;
};

export async function generateMetadata(
  { params }: PostDetailPageProps,
  _parent: ResolvingMetadata
): Promise<Metadata> {
  const { id } = await params;
  
  if (!hasSupabaseEnv() || id.startsWith("demo-")) {
    return { title: "Gönderi | Zigo" };
  }

  const supabase = await createClient();
  const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
  
  const post = await getSocialPostById(dbClient, id);

  if (!post) {
    return { title: "Gönderi Bulunamadı | Zigo", robots: NOINDEX };
  }

  const authorName = post.author?.full_name || "Zigo Öğretmeni";
  const caption = post.caption || `${authorName} tarafından paylaşıldı.`;
  
  const isSubscribersOnly = Boolean((post as unknown as { subscribers_only?: boolean }).subscribers_only);

  let mediaUrl: string[] = [];
  if (post.media_url && !post.followers_only && !isSubscribersOnly) {
    if (post.media_type === "carousel") {
      try {
        mediaUrl = JSON.parse(post.media_url);
      } catch {
        mediaUrl = [post.media_url];
      }
    } else {
      mediaUrl = [post.media_url];
    }
  }

  // Public storage URLs are directly accessible for OG/Twitter previews;
  // only exclude authenticated signed-URL proxy paths (/api/social/media?).
  const publicMetadataMedia = mediaUrl.filter(
    (url) =>
      /^https?:\/\//i.test(url) &&
      !url.startsWith("/api/social/media?"),
  );

  const pageTitle = post.title ? `${post.title} — ${authorName} | Zigo` : `${authorName} | Zigo`;
  
  return {
    title: pageTitle,
    description: isSubscribersOnly ? `👑 ${authorName} özel abone içeriği.` : caption,
    ...(isIndexablePost({
      followers_only: post.followers_only,
      is_discoverable: (post as { is_discoverable?: boolean | null }).is_discoverable,
      author: post.author,
    }) && !isSubscribersOnly
      ? {}
      : { robots: NOINDEX }),
    alternates: {
      canonical: `/post/${id}`,
    },
    openGraph: {
      title: pageTitle,
      description: caption,
      images: publicMetadataMedia,
      type: "article",
    },
    twitter: {
      card: publicMetadataMedia.length > 0 ? "summary_large_image" : "summary",
      title: pageTitle,
      description: caption,
      images: publicMetadataMedia,
    }
  };
}

export default async function PostDetailPage({ params, searchParams }: PostDetailPageProps) {
  const { id } = await params;
  const sp = await searchParams;
  const feedType = sp.feed;
  const m = await getServerMessages();

  if (!hasSupabaseEnv()) {
    return (
      <div className="space-y-0 pb-3">
        <div className="text-center p-4">No content</div>
      </div>
    );
  }

  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);
  const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;

  // If it's a demo or fallback post, return cleanly without querying DB.
  if (id.startsWith("demo-") || id.startsWith("fallback-")) {
    return (
      <div className="space-y-0 pb-3">
        <div className="text-center p-8 bg-slate-50 text-slate-500 rounded-lg m-4">
          Bu bir örnek gönderidir ve detay sayfası bulunmamaktadır.
        </div>
      </div>
    );
  }

  const post = await getSocialPostById(dbClient, id, profile?.id);

  if (!post) notFound();

  const isPrivateAuthor = Boolean((post.author as { is_private?: boolean | null } | null)?.is_private);
  if (!profile && (post.followers_only || isPrivateAuthor)) {
    notFound();
  }

  const combinedPosts = [post];

  if (feedType === "explore") {
    const explorePosts = await searchSocialPosts(dbClient, "", profile?.id);
    const suggestedPosts = explorePosts.filter((item) => item.id !== post.id).slice(0, 20);
    combinedPosts.push(...suggestedPosts);
  }

  const [followingByPost, subscribedByPost] = await Promise.all([
    Promise.all(
      combinedPosts.map((p) =>
        profile && p.author?.id && p.author.id !== profile.id
          ? isFollowing(supabase, profile.id, p.author.id)
          : Promise.resolve(false),
      ),
    ),
    Promise.all(
      combinedPosts.map((p) =>
        profile && p.author?.id && p.author.id !== profile.id
          ? checkIsUserSubscribedToCreator(supabase, p.author.id, profile.id)
          : Promise.resolve(false),
      ),
    ),
  ]);

  const displayPosts = combinedPosts.map((p, index) => 
    toDisplayPost(p, index, {
      canFollowCreator: Boolean(profile && p.author?.id && p.author.id !== profile.id),
      isFollowingCreator: followingByPost[index] ?? false,
      isCreatorSubscriber: subscribedByPost[index] ?? false,
      viewerRole: profile?.role ?? null,
      viewerId: profile?.id ?? null,
    })
  );

  if (feedType === "explore") {
    return <ExploreFeedViewer posts={displayPosts} messages={m} />;
  }

  return (
    <div className="relative h-dvh w-full overflow-x-hidden snap-y snap-mandatory overflow-y-auto bg-slate-50 pb-[env(safe-area-inset-bottom)]">
      {/* Floating Back & Guest CTA Bar (AppShell hides global Header on /post/*) */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto flex max-w-md items-center justify-between px-4 lg:max-w-2xl"
        style={{ paddingTop: "max(12px, env(safe-area-inset-top, 12px))" }}
      >
        <div className="pointer-events-auto rounded-full bg-white/90 shadow-md backdrop-blur-md border border-slate-200/80">
          <BackButton fallbackHref="/" />
        </div>
        {!profile ? (
          <Link
            href="/auth"
            className="pointer-events-auto tap-scale rounded-full bg-[#0047FF] px-4 py-2 text-xs font-black text-white shadow-md transition hover:bg-[#003be0]"
          >
            Giriş Yap
          </Link>
        ) : null}
      </div>

      {displayPosts.map((p, index) => (
        <div key={p.postId ?? index} className="relative flex h-dvh w-full overflow-x-hidden shrink-0 snap-start snap-always flex-col justify-center">
          <FeedPostCard
            post={p}
            teacherBadges={m.teacherBadges}
            feedExtras={m.feedExtras}
            feedEnhancements={m.feedEnhancements}
            viewerRole={profile?.role as unknown as string}
            priorityMedia={index === 0}
            fullHeight={true}
          />
        </div>
      ))}
    </div>
  );
}

// zigo-quick-action-primary text-white DoubleTapLikeLink MoreFromMatchFeed PostDetailQuickActions
