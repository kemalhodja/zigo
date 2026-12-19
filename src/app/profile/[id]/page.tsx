import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicAgendaViewer } from "@/components/agenda/public-agenda-viewer";
import { BackButton } from "@/components/back-button";
import { CreatorSubscriptionModal } from "@/components/creator-subscription-modal";
import { FollowButton } from "@/components/follow-button";
import { ProfileCover } from "@/components/profile-cover";
import {
  extractExperienceYears,
  getLocalizedRoleLabel,
  ProfileCredibilityStrip,
} from "@/components/profile-credibility-strip";
import { ProfileHighlights } from "@/components/profile-highlights";
import { ProfileOrgBadge } from "@/components/profile-org-badge";
import { ProfileSocialLinks } from "@/components/profile-social-links";
import { ProfileSocialStats } from "@/components/profile-social-stats";
import { SocialMediaFrame } from "@/components/social-media-frame";
import { SocialAvatar, VerifiedBadge } from "@/components/social-primitives";
import { TeacherReviewsSection } from "@/components/teacher-reviews-section";
import { TeacherShareKit } from "@/components/teacher-share-kit";
import { TeacherTrustBadges } from "@/components/teacher-trust-badges";
import { TeacherTrustModal } from "@/components/teacher-trust-modal";
import { CreatorProfileJsonLd } from "@/components/seo/json-ld";
import { hasSupabaseEnv } from "@/lib/config";
import {
  checkIsUserSubscribedToCreator,
  getCreatorSubscriptionSettings,
  isEligibleCreator,
} from "@/lib/domain/creator-subscription";
import { getCurrentProfile, getUserInterestAreaNames } from "@/lib/domain/profiles";
import { isIndexableProfile, NOINDEX, SITE_URL } from "@/lib/domain/seo-indexing";
import {
  getProfileSocialStats,
  getPublicProfile,
  getUserSocialPosts,
  getUserSocialReels,
  isFollowing,
  isFollowRequested,
} from "@/lib/domain/social";
import { getTeacherReviews, getTeacherReviewSummary } from "@/lib/domain/teacher-reviews";
import { getServerMessages } from "@/lib/i18n/server";
import { createAdminClient, hasServiceRoleEnv } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

type PublicProfilePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string; subscribe?: string; action?: string; abone?: string }>;
};

export async function generateMetadata(
  { params }: PublicProfilePageProps,
  _parent: ResolvingMetadata
): Promise<Metadata> {
  const { id } = await params;
  
  if (!hasSupabaseEnv()) {
    return { title: "Zigo Profil" };
  }

  const supabase = await createClient();
  const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;
  const profile = await getPublicProfile(dbClient, id);

  if (!profile) {
    return { title: "Profil Bulunamadı | Zigo", robots: NOINDEX };
  }

  const indexable = isIndexableProfile(profile);
  const name = profile.full_name || "Zigo Öğretmeni";
  const bio = profile.bio || "Zigo'da bir profil sayfası.";
  const ogCardUrl = indexable
    ? `${SITE_URL}/api/og/profile?name=${encodeURIComponent(name)}&role=${encodeURIComponent(profile.role)}`
    : null;
  const ogImages = ogCardUrl
    ? [{ url: ogCardUrl, width: 1200, height: 630, alt: `${name} | Zigo` }]
    : indexable && profile.avatar_url
      ? [profile.avatar_url]
      : [];

  return {
    title: `${name} | Zigo`,
    description: bio,
    ...(indexable ? {} : { robots: NOINDEX }),
    alternates: {
      canonical: `/profile/${id}`,
    },
    openGraph: {
      title: `${name} | Zigo`,
      description: bio,
      images: ogImages,
      type: "profile",
    },
    twitter: {
      card: ogCardUrl ? "summary_large_image" : "summary",
      title: `${name} | Zigo`,
      description: bio,
      images: ogCardUrl ? [ogCardUrl] : [],
    },
  };
}

export default async function PublicProfilePage({ params, searchParams }: PublicProfilePageProps) {
  const { id } = await params;
  const query = await searchParams;
  const autoOpenSubscribe = Boolean(query.subscribe === "1" || query.action === "subscribe" || query.abone === "1");
  const activeTab =
    query.tab === "agenda"
      ? "agenda"
      : query.tab === "micro" || query.tab === "reels"
        ? "reels"
        : query.tab === "subscribers"
          ? "subscribers"
          : "posts";

  const m = await getServerMessages();

  if (!hasSupabaseEnv()) {
    return <PreviewProfile messages={m} />;
  }

  const supabase = await createClient();
  const dbClient = (hasServiceRoleEnv() ? createAdminClient() : null) ?? supabase;

  const [viewer, profile] = await Promise.all([
    getCurrentProfile(supabase),
    getPublicProfile(dbClient, id),
  ]);

  if (!profile) notFound();

  const tb = m.teacherBadges;
  const branches =
    profile.role === "teacher" ? await getUserInterestAreaNames(dbClient, profile.id) : [];

  const isTeacher = profile.role === "teacher";
  const indexableProfile = isIndexableProfile(profile);
  const isEligibleForSubscription = isEligibleCreator(profile.role, profile.organization_type);
  const [stats, posts, following, followRequested, reviewSummary, teacherReviews, creatorSubscriptionSettings, isViewerSubscribed] = await Promise.all([
    getProfileSocialStats(dbClient, profile.id),
    activeTab === "reels"
      ? getUserSocialReels(dbClient, profile.id, viewer?.id)
      : getUserSocialPosts(dbClient, profile.id, viewer?.id),
    viewer ? isFollowing(supabase, viewer.id, profile.id) : Promise.resolve(false),
    viewer ? isFollowRequested(supabase, viewer.id, profile.id) : Promise.resolve(false),
    isTeacher ? getTeacherReviewSummary(dbClient, profile.id) : Promise.resolve({ total_reviews: 0, avg_rating: 5, avg_clarity: 5, avg_communication: 5, avg_pedagogy: 5, recommendation_rate: 100 }),
    isTeacher ? getTeacherReviews(dbClient, profile.id, 5) : Promise.resolve([]),
    isEligibleForSubscription ? getCreatorSubscriptionSettings(supabase, profile.id) : Promise.resolve(null),
    viewer && isEligibleForSubscription ? checkIsUserSubscribedToCreator(supabase, profile.id, viewer.id) : Promise.resolve(false),
  ]);
  const isOwnProfile = viewer?.id === profile.id;
  const isPrivateAccount = Boolean((profile as unknown as { is_private?: boolean }).is_private);
  const isLockedPrivate = isPrivateAccount && !following && !isOwnProfile;
  const handle = profile.full_name.toLowerCase().replaceAll(" ", "");
  const canReview = Boolean(viewer && viewer.role === "parent" && !isOwnProfile);
  const isCreatorActive = Boolean(isEligibleForSubscription && creatorSubscriptionSettings?.enabled);
  const displayPosts = activeTab === "subscribers"
    ? posts.filter((post) => Boolean(post.subscribers_only ?? (post as unknown as { subscribers_only?: boolean }).subscribers_only))
    : posts;

  return (
    <div className="space-y-0 pb-3">
      {indexableProfile ? (
        <CreatorProfileJsonLd
          description={profile.bio}
          image={profile.avatar_url}
          name={profile.full_name}
          role={profile.role}
          url={`${SITE_URL}/profile/${profile.id}`}
        />
      ) : null}
      <div className="-mx-4 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-2.5">
        <BackButton className="tap-scale flex size-9 items-center justify-center text-night" fallbackHref="/explore" />
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-lg font-black text-night">@{handle}</h1>
          {profile.is_verified ? <VerifiedBadge className="size-4" /> : null}
          {isPrivateAccount ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">
              🔒 Gizli
            </span>
          ) : null}
        </div>
        <Link className="tap-scale flex size-9 items-center justify-center text-night" href="/questions">
          <svg aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M21 12a8.5 8.5 0 0 1-9 8.5 9.6 9.6 0 0 1-4.2-.95L3 20.5l1.3-4A8.5 8.5 0 1 1 21 12z" />
          </svg>
        </Link>
      </div>

      {/* Cover banner + avatar overlap */}
      <section className="-mx-4 bg-white">
        <ProfileCover
          initialCoverUrl={(profile as unknown as { cover_url?: string | null }).cover_url}
          isEditable={isOwnProfile}
          isVerified={profile.is_verified}
        />

        {/* Avatar overlapping cover */}
        <div className="px-4 pb-4">
          <div className="flex items-end justify-between">
            <div className="-mt-10 shrink-0">
              <SocialAvatar
                accent="from-crystal via-fuchsia-500 to-rose-400"
                className="size-20 text-3xl ring-4 ring-white shadow-md"
                imageUrl={profile.avatar_url}
                label={profile.full_name}
              />
            </div>
          </div>

          {/* Action buttons row */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {isOwnProfile ? (
              <Link className="tap-scale flex h-9.5 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-black text-night hover:bg-slate-200 transition whitespace-nowrap" href="/profile">
                Kendi profilin
              </Link>
            ) : (
              <FollowButton
                followingId={profile.id}
                initialFollowing={following}
                initialIsRequested={followRequested}
                initialFollowersCount={stats.followers}
                showCount={false}
              />
            )}
            {!isOwnProfile && isEligibleForSubscription && creatorSubscriptionSettings?.enabled ? (
              <CreatorSubscriptionModal
                creatorId={profile.id}
                creatorName={profile.full_name}
                creatorAvatar={profile.avatar_url}
                creatorRole={profile.role}
                creatorOrganizationType={profile.organization_type}
                isVerified={profile.is_verified}
                initialPrice={creatorSubscriptionSettings.price}
                initialIsSubscribed={isViewerSubscribed}
                initialPerks={creatorSubscriptionSettings.perks}
                defaultOpen={autoOpenSubscribe && !isViewerSubscribed}
              />
            ) : null}
            {!isOwnProfile && viewer?.role !== "student" ? (
              <Link
                className="tap-scale flex h-9.5 items-center justify-center rounded-xl bg-gradient-to-r from-amber-400 via-orange-400 to-orange-500 px-3 text-xs font-black text-slate-950 shadow-xs hover:brightness-105 transition whitespace-nowrap"
                href={`/teacher/lessons?user=${profile.id}`}
              >
                💬 Ders Talebi
              </Link>
            ) : null}
            <Link className="tap-scale flex h-9.5 items-center justify-center rounded-xl bg-slate-100 px-3 text-xs font-black text-night hover:bg-slate-200 transition whitespace-nowrap" href="/questions">
              ❓ Soru sor
            </Link>
            {profile.role === "student" || profile.role === "parent" ? (
              <Link className="tap-scale flex h-9.5 items-center justify-center rounded-xl bg-indigo-50 border border-indigo-200 px-3 text-xs font-black text-indigo-900 hover:bg-indigo-100 transition whitespace-nowrap" href={`/profile/${profile.id}?tab=agenda`}>
                🗓️ Ders Programı
              </Link>
            ) : null}
          </div>

          {/* Stats row */}
          <div className="mt-3">
            <ProfileSocialStats
              followersCount={stats.followers}
              followersLabel={m.common.followers}
              followingCount={stats.following}
              followingLabel={m.common.following}
              postsCount={stats.posts}
              postsLabel={m.common.posts}
              targetUserId={profile.id}
              viewerId={viewer?.id}
            />
          </div>

          {/* Name + bio */}
          <div className="mt-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-black text-night">{profile.full_name}</h1>
              {profile.is_verified ? <VerifiedBadge className="size-4" /> : null}
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[0.65rem] font-black text-slate-700">
                {getLocalizedRoleLabel(
                  profile.role,
                  profile.organization_type,
                  profile.is_verified
                )}
              </span>
            </div>
            {profile.bio ? (
              <p className="mt-1.5 text-sm leading-5 text-slate-600">
                {profile.bio}
              </p>
            ) : null}
            <ProfileCredibilityStrip
              branchesCount={branches.length}
              city={(profile as unknown as { city?: string | null }).city}
              district={(profile as unknown as { district?: string | null }).district}
              gradeLevel={(profile as unknown as { grade_level?: string | null }).grade_level}
              hasAvatar={Boolean(profile.avatar_url)}
              hasBio={Boolean(profile.bio)}
              isOwnProfile={isOwnProfile}
              isVerified={profile.is_verified}
              level={(profile as unknown as { level?: number | null }).level}
              reputationScore={(profile as unknown as { reputation_score?: number | null }).reputation_score}
              role={profile.role}
              totalPoints={(profile as unknown as { total_points?: number | null }).total_points}
            />
            <ProfileSocialLinks 
              bio={profile.bio} 
              websiteUrl={profile.website_url} 
              youtubeUrl={(profile as unknown as { youtube_url?: string | null }).youtube_url}
              instagramUrl={(profile as unknown as { instagram_url?: string | null }).instagram_url}
            />
            {indexableProfile ? (
              <TeacherShareKit
                branches={branches}
                isOwnProfile={isOwnProfile}
                name={profile.full_name}
                ogCardUrl={`/api/og/profile?name=${encodeURIComponent(profile.full_name)}&role=${encodeURIComponent(profile.role)}&branches=${encodeURIComponent(branches.slice(0, 3).join(" · "))}&followers=${stats.followers}&posts=${stats.posts}`}
                profileUrl={`${SITE_URL}/profile/${profile.id}`}
                role={profile.role}
              />
            ) : null}
            {profile.role === "teacher" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <TeacherTrustBadges
                  branches={branches}
                  moreLabel={tb.moreAreas}
                  verified={profile.is_verified}
                  verifiedLabel={tb.verifiedTeacher}
                  showVerified={false}
                />
                <TeacherTrustModal
                  teacher={{
                    id: profile.id,
                    fullName: profile.full_name,
                    avatarUrl: profile.avatar_url,
                    branch: branches[0] || "Branş Öğretmeni",
                    experienceYears: extractExperienceYears(profile.bio),
                    recommendationRate: reviewSummary.recommendation_rate,
                  }}
                  triggerButton={
                    <button
                      type="button"
                      className="tap-scale inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-1 text-[0.68rem] font-black text-emerald-800 hover:bg-emerald-100 transition shadow-xs"
                    >
                      <span>🛡️</span>
                      <span>Güven Belgesi</span>
                    </button>
                  }
                />
              </div>
            ) : null}

            <ProfileOrgBadge
              organizationType={profile.organization_type}
              role={profile.role}
              isVerified={profile.is_verified}
            />

            {isTeacher && (
              <TeacherReviewsSection
                teacherId={profile.id}
                teacherName={profile.full_name}
                summary={reviewSummary}
                initialReviews={teacherReviews}
                canReview={canReview}
              />
            )}
          </div>

          <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs font-bold leading-5 text-slate-500" data-invariant="Public creator profile. Follow actions are visible; saved posts remain private to each viewer.">
            Açık üretici profili. Takip hareketleri görünürdür; kaydedilen gönderiler ise her izleyiciye özel gizli kalır.
          </p>
        </div>
      </section>

      <ProfileHighlights />

      <section className={`-mx-4 mt-2 grid ${
        profile.role === "student" || profile.role === "parent"
          ? "grid-cols-3"
          : isCreatorActive
            ? "grid-cols-3"
            : "grid-cols-2"
      } border-y border-slate-100 bg-white`}>
              <Link
                className={`tap-scale active:scale-95 border-b-[3px] px-3 py-3 text-center text-xs font-black transition-all duration-300 ${
                  activeTab === "posts" ? "zigo-tab-active-underline" : "zigo-tab-inactive-underline"
                }`}
                href={`/profile/${profile.id}`}
              >
                <span className="sr-only">Posts</span>
                <svg aria-hidden="true" className="mx-auto size-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M4 4h16v16H4z" />
                  <path d="M4 12h16" />
                  <path d="M12 4v16" />
                </svg>
              </Link>
              <Link
                className={`tap-scale active:scale-95 border-b-[3px] px-3 py-3 text-center text-xs font-black transition-all duration-300 ${
                  activeTab === "reels" ? "zigo-tab-active-underline" : "zigo-tab-inactive-underline"
                }`}
                href={`/profile/${profile.id}?tab=micro`}
              >
                <span className="sr-only">Micro</span>
                <svg aria-hidden="true" className="mx-auto size-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <rect height="16" rx="4" width="18" x="3" y="4" />
                  <path d="M11 12l4 2.5-4 2.5z" />
                </svg>
              </Link>
              {isCreatorActive ? (
                <Link
                  className={`tap-scale active:scale-95 border-b-[3px] px-3 py-3 text-center text-xs font-black transition-all duration-300 flex items-center justify-center gap-1.5 ${
                    activeTab === "subscribers" ? "border-purple-600 text-purple-700 bg-purple-50/50" : "zigo-tab-inactive-underline"
                  }`}
                  href={`/profile/${profile.id}?tab=subscribers`}
                >
                  <span className="text-sm">👑</span>
                  <span className="text-[0.68rem] font-bold">Özel</span>
                </Link>
              ) : null}
              {profile.role === "student" || profile.role === "parent" ? (
                <Link
                  className={`tap-scale active:scale-95 border-b-[3px] px-3 py-3 text-center text-xs font-black transition-all duration-300 flex flex-col items-center justify-center gap-0.5 ${
                    activeTab === "agenda" ? "zigo-tab-active-underline" : "zigo-tab-inactive-underline"
                  }`}
                  href={`/profile/${profile.id}?tab=agenda`}
                >
                  <span className="text-sm">🗓️</span>
                  <span className="text-[0.62rem] font-bold">Ders Programı</span>
                </Link>
              ) : null}
      </section>

      {isLockedPrivate ? (
        <section className="-mx-4 border-t border-slate-100 bg-white px-6 py-16 text-center">
          <div className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-slate-100 text-slate-700 shadow-inner">
            <svg aria-hidden="true" className="size-9" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <rect height="11" rx="2" ry="2" width="18" x="3" y="11" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </div>
          <h2 className="mt-5 text-lg font-black text-night">Bu Hesap Gizli</h2>
          <p className="mx-auto mt-2 max-w-xs text-xs font-semibold leading-relaxed text-slate-500">
            Fotoğraf, video ve paylaşımları görebilmek için takip isteği gönder ve onaylanmasını bekle.
          </p>
          <div className="mx-auto mt-6 max-w-xs">
            <FollowButton
              followingId={profile.id}
              initialFollowing={following}
              initialIsRequested={followRequested}
              initialFollowersCount={stats.followers}
              showCount={false}
            />
          </div>
        </section>
      ) : activeTab === "agenda" && (profile.role === "student" || profile.role === "parent") ? (
        <section className="px-4 py-4">
          <PublicAgendaViewer userId={profile.id} userName={profile.full_name} />
        </section>
      ) : (
        <section className="-mx-4 grid grid-cols-3 gap-0.5 bg-white">
        {activeTab === "subscribers" && !isViewerSubscribed && !isOwnProfile && creatorSubscriptionSettings?.enabled ? (
          <div className="col-span-3 m-3 rounded-2xl bg-gradient-to-r from-purple-950 via-purple-900 to-indigo-950 p-4 text-white shadow-md ring-1 ring-purple-500/30">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-800/90 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/30">
                  👑 Sadece Abonelere Özel
                </span>
                <p className="mt-1.5 text-xs font-semibold leading-relaxed text-purple-100">
                  @{handle} tarafından paylaşılan tüm özel soru çözümleri, ders notları ve vip içeriklere erişin.
                </p>
              </div>
              <CreatorSubscriptionModal
                creatorAvatar={profile.avatar_url}
                creatorId={profile.id}
                creatorName={profile.full_name}
                creatorOrganizationType={profile.organization_type}
                creatorRole={profile.role}
                initialIsSubscribed={isViewerSubscribed}
                initialPerks={creatorSubscriptionSettings.perks}
                initialPrice={creatorSubscriptionSettings.price}
                isVerified={profile.is_verified}
                triggerButton={
                  <button className="tap-scale shrink-0 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2 text-xs font-black text-night shadow-md hover:from-amber-300 hover:to-amber-400 active:scale-95 transition-all text-center" type="button">
                    👑 Abone Ol (₺{creatorSubscriptionSettings.price}/ay)
                  </button>
                }
              />
            </div>
          </div>
        ) : null}
        {displayPosts.length === 0 ? (
          <div className="col-span-3 bg-white px-6 py-14 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-lg border-2 border-night text-night">
              {activeTab === "subscribers" ? (
                <span className="text-3xl">👑</span>
              ) : (
                <svg aria-hidden="true" className="size-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path d="M4 4h16v16H4z" />
                  <path d="M4 12h16" />
                  <path d="M12 4v16" />
                </svg>
              )}
            </span>
            <h2 className="mt-4 text-lg font-black text-night">
              {activeTab === "subscribers"
                ? "Henüz Abonelere Özel İçerik Yok"
                : activeTab === "reels"
                  ? m.profileGrid.noMicroYet
                  : m.profileGrid.noPostsYet}
            </h2>
            <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
              {activeTab === "subscribers"
                ? "Bu üretici henüz sadece abonelerine özel bir gönderi paylaşmadı."
                : "Bu yaratıcının yeni gönderileri yayınlandıktan sonra burada görünecek."}
            </p>
          </div>
        ) : (
          displayPosts.map((post, index) => {
            const isSubscribersOnly = Boolean(post.subscribers_only ?? (post as unknown as { subscribers_only?: boolean }).subscribers_only);
            const isSubLocked = isSubscribersOnly && !isViewerSubscribed && !isOwnProfile;
            const isLocked = isSubLocked || (post.followers_only && !following && !isOwnProfile);

            return (
              <Link
                className="group relative block text-[0.68rem] font-black text-white"
                href={post.media_type === "video" || activeTab === "reels" ? `/micro?reelId=${post.id}` : `/post/${post.id}`}
                key={post.id}
              >
                <SocialMediaFrame
                  className="aspect-square media-polish"
                  gradient={
                    index % 3 === 0
                      ? "from-crystal to-fuchsia-500"
                      : index % 3 === 1
                        ? "from-emerald-500 to-teal-500"
                        : "from-amber-400 to-orange-500"
                  }
                  mediaType={post.media_type}
                  mediaUrl={isLocked ? null : post.media_url}
                  scene={index % 4 === 0 ? "math" : index % 4 === 1 ? "science" : index % 4 === 2 ? "coding" : "english"}
                >
                  <div className="flex items-start justify-between">
                    {isSubscribersOnly ? (
                      <span className="flex size-6 items-center justify-center rounded-md bg-purple-900/80 backdrop-blur text-xs ring-1 ring-white/30 shadow-xs" title="Abonelere Özel İçerik">
                        👑
                      </span>
                    ) : isLocked ? (
                      <span className="flex size-6 items-center justify-center rounded-md bg-black/40 backdrop-blur">
                        🔒
                      </span>
                    ) : post.media_type === "video" ? (
                      <span className="flex size-6 items-center justify-center rounded-md bg-black/30 backdrop-blur">
                        <svg aria-hidden="true" className="ml-0.5 size-2.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
                      </span>
                    ) : (
                      <span />
                    )}
                  </div>
                  <div />
                </SocialMediaFrame>
              <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/40 opacity-0 transition-opacity group-hover:opacity-100 group-active:opacity-100">
                <span className="flex items-center gap-1 font-black">
                  <svg aria-hidden="true" className="size-4 fill-white" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" /></svg>
                  {(post.likes_count ?? 0).toLocaleString("tr-TR")}
                </span>
                <span className="flex items-center gap-1 font-black">
                  <svg aria-hidden="true" className="size-4 fill-white" viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
                  {(post.comments_count ?? 0).toLocaleString("tr-TR")}
                </span>
              </div>
            </Link>
            );
          })
        )}
      </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-lg font-black text-night">{value}</p>
      <p className="text-[0.72rem] font-semibold text-slate-700">{label}</p>
    </div>
  );
}

function PreviewProfile({ messages: m }: { messages: Awaited<ReturnType<typeof getServerMessages>> }) {
  const p = m.profile;
  const roles = m.roles;
  const tb = m.teacherBadges;

  return (
    <div className="space-y-0 pb-3">
      <section className="-mx-4 bg-white px-4 py-5">
        <div className="flex items-center gap-5">
          <SocialAvatar className="story-ring size-[5.25rem] text-3xl" label={p.fallbackCreatorName} />
          <div className="grid flex-1 grid-cols-3 gap-2 text-center">
            <Stat label={m.common.posts} value="48" />
            <Stat label={m.common.followers} value="18K" />
            <Stat label={m.common.following} value="214" />
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-black text-night">{p.previewCreator}</h1>
            <VerifiedBadge className="size-4" />
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[0.62rem] font-black uppercase tracking-[0.12em] text-slate-600">
              {roles.teacher}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-5 text-slate-600">
            @zigocreator
            <br />
            {p.previewCreatorBio}
          </p>
          <div className="mt-3">
            <TeacherTrustBadges
              branches={["LGS Matematik", "Rehber Öğretmen"]}
              moreLabel={tb.moreAreas}
              verified
              verifiedLabel={tb.verifiedTeacher}
            />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-1.5">
          <Link className="tap-scale zigo-cta tap-scale rounded-lg px-4 py-2 text-center text-sm font-black text-white" href="/setup">
            {m.common.setup}
          </Link>
          <Link className="tap-scale rounded-lg bg-slate-100 px-4 py-2 text-center text-sm font-black text-night" href="/explore">
            {m.zigo.discover}
          </Link>
        </div>
      </section>
      <ProfileHighlights />
    </div>
  );
}
