import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { ACTIVE_CHILD_PROFILE_COOKIE } from "@/lib/server/active-child-profile";

export const metadata: Metadata = {
  title: "Öğrenme Merkezi | Dersler, Soru Çözümleri ve Quizler",
  description:
    "Zigo Öğrenme Merkezi: İlkokul, ortaokul, LGS ve YKS müfredatına uygun interaktif mikro dersler, günlük quizler, odak seansları ve soru çözümleri.",
  keywords: [
    "öğrenme merkezi",
    "mikro dersler",
    "online soru çözümü",
    "lgs hazırlık dersleri",
    "yks ders videoları",
    "günlük quizler",
    "zigo öğren",
  ],
  alternates: {
    canonical: "/learn",
  },
};

import { DailyMissionsCard } from "@/components/daily-missions-card";
import { LearnQuizCard } from "@/components/learn-quiz-card";
import { LearnVideoCard } from "@/components/learn-video-card";
import { LiveFocusPulse } from "@/components/live-focus-pulse";
import { StateCard } from "@/components/state-card";
import { hasSupabaseEnv, withSupabaseFallback } from "@/lib/config";
import { getChildPersonalizedFeed, getChildProfiles } from "@/lib/domain/children";
import { allowDemoContent } from "@/lib/domain/demo-env";
import { getPersonalizedFeed } from "@/lib/domain/feed";
import { orderQuizzesForHabitLoop } from "@/lib/domain/habit-loop";
import { getChildMatchedQuizzes } from "@/lib/domain/learning";
import { getMatchedQuizzes } from "@/lib/domain/learning";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { buildDemoLessons } from "@/lib/i18n/demo-feed";
import { getServerMessages } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

function LearnSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="-mx-4 border-b border-violet-100 bg-white px-4 py-6">
        <div className="h-32 bg-gradient-to-br from-violet-100 to-pink-100 rounded-xl" />
      </div>
      <div className="-mx-4 bg-white px-4 py-4">
        <div className="h-24 bg-slate-100 rounded-xl" />
      </div>
      <div className="space-y-4">
        <div className="h-8 bg-slate-100 rounded" />
        <div className="grid gap-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-slate-100 rounded-xl" />)}
        </div>
      </div>
      <div className="space-y-4">
        <div className="h-8 bg-slate-100 rounded" />
        <div className="grid gap-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-slate-100 rounded-xl" />)}
        </div>
      </div>
    </div>
  );
}

type LearnPageProps = {
  searchParams: Promise<{ from?: string; areaId?: string; quizId?: string; childProfileId?: string }>;
};

export default async function LearnPage({ searchParams }: LearnPageProps) {
  const messages = await getServerMessages();
  const params = await searchParams;
  const preferredAreaId = params.areaId ? Number.parseInt(params.areaId, 10) : null;
  const preferredQuizId = params.quizId ?? null;
  const requestedChildId = params.childProfileId ?? (await cookies()).get(ACTIVE_CHILD_PROFILE_COOKIE)?.value ?? null;
  const fromMicro = params.from === "micro";
  const demoLessons = buildDemoLessons(messages.demo);

  if (!hasSupabaseEnv()) {
    if (allowDemoContent()) {
      return <LearnPreview mode="preview" demoLessons={demoLessons} messages={messages} />;
    }
    return (
      <StateCard
        action={<Link className="font-black text-crystal" href="/setup">{messages.preview.setup}</Link>}
        description={messages.preview.message}
        title={messages.common.signIn}
      />
    );
  }

  const previewFallback = allowDemoContent() ? (
    <LearnPreview mode="preview" demoLessons={demoLessons} messages={messages} />
  ) : (
    <StateCard
      action={<Link className="font-black text-crystal" href="/auth?next=/learn">{messages.common.signIn}</Link>}
      description={messages.learnPage.signInProgressDesc}
      title={messages.learnPage.signInProgress}
    />
  );

  return withSupabaseFallback(async () => {
  const supabase = await createClient();
  const profile = await getCurrentProfile(supabase);

  if (!profile) {
    return (
      <StateCard
        action={<Link className="font-black text-crystal" href="/auth?next=/learn">{messages.common.signIn}</Link>}
        description={messages.learnPage.signInProgressDesc}
        title={messages.learnPage.signInProgress}
      />
    );
  }

  if (profile.role === "teacher") {
    const messages = await getServerMessages();
    const l = messages.dashboard.learn;
    const t = messages.dashboard.teacher;
    return (
      <StateCard
        title={l.teacherTitle}
        description={l.teacherDesc}
        action={
          <Link className="font-black text-crystal" href="/teacher">
            {t.studio}
          </Link>
        }
      />
    );
  }

  if (profile.role === "student") {
    return (
      <div className="space-y-5">
        <Suspense fallback={<LearnSkeleton />}>
          <StudentLearnContent 
            supabase={supabase} 
            profile={profile} 
            messages={messages} 
            preferredAreaId={preferredAreaId}
            preferredQuizId={preferredQuizId}
            fromMicro={fromMicro}
          />
        </Suspense>
      </div>
    );
  }

  const children = await getChildProfiles(supabase);
  const l = messages.learnPage;

  if (children.length === 0) {
    return (
      <StateCard
        title={l.createChildFirst}
        description={l.createChildDesc}
        action={
          <Link className="font-black text-crystal" href="/family">
            {l.familyDashboard}
          </Link>
        }
      />
    );
  }

  const activeChildren = requestedChildId
    ? children.filter((child) => child.id === requestedChildId)
    : children;
  const scopedChildren = activeChildren.length > 0 ? activeChildren : children;

  const childLearning = await Promise.all(
    scopedChildren.map(async (child) => ({
      child,
      quizzes: await getChildMatchedQuizzes(supabase, child.id),
      videos: (await getChildPersonalizedFeed(supabase, child.id)).filter((post) =>
        Boolean(post.media_url),
      ),
    })),
  );

  return (
    <div className="space-y-5">
      <section className="-mx-4 border-b border-slate-100 bg-white px-4 pb-4">
        <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-500">{l.parentManaged}</p>
        <h2 className="mt-1 text-2xl font-black text-night">{l.learnWithChild}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">{l.parentLearnDesc}</p>
      </section>


      {childLearning.map(({ child, quizzes, videos }) => (
        <section className="-mx-4 space-y-4 bg-white px-4 py-5" key={child.id}>
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-crystal">
                {child.age_group ?? l.childProfileLabel}
              </p>
              <h3 className="mt-2 text-2xl font-black text-night">{child.display_name}</h3>
            </div>
            <span className="rounded-lg bg-violet-100 px-4 py-2 text-sm font-black text-crystal">
              {child.total_points} Zigo
            </span>
          </div>

          {quizzes.map((quiz) => (
            <LearnQuizCard childProfileId={child.id} key={quiz.id} quiz={quiz} />
          ))}
          {videos.map((post) => (
            <LearnVideoCard childProfileId={child.id} key={post.id} post={post} />
          ))}
          {quizzes.length === 0 && videos.length === 0 ? (
            <StateCard title={l.noContent} description={l.noContentDesc} />
          ) : null}
        </section>
      ))}
    </div>
  );
  }, previewFallback);
}

function LearnPreview({
  mode,
  demoLessons,
  messages,
}: {
  mode: "preview" | "signed-out";
  demoLessons: ReturnType<typeof buildDemoLessons>;
  messages: Awaited<ReturnType<typeof getServerMessages>>;
}) {
  const l = messages.dashboard.student;
  return (
    <div className="space-y-6">
      <LearnQuestHero
        messages={messages}
        mode={mode}
        points={340}
        quizCount={demoLessons.filter((lesson) => lesson.reward === "+10").length}
        videoCount={demoLessons.length}
      />

      <LiveFocusPulse />

      {mode === "signed-out" ? (
        <StateCard
          title={l.signInTitle}
          description={l.signInDesc}
          action={
            <Link className="font-black text-crystal" href="/auth">
              {messages.common.signIn}
            </Link>
          }
        />
      ) : null}


      <LearnRewardPath messages={messages} points={340} />

      <LearnHubSummary
        messages={messages}
        points={340}
        quizCount={demoLessons.filter((lesson) => lesson.reward === "+10").length}
        videoCount={demoLessons.length}
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-black text-night">{messages.learnUi.todayStack}</h3>
          <span className="rounded-lg bg-mint px-3 py-1 text-xs font-black text-night">
            {messages.learnUi.safe}
          </span>
        </div>
        {demoLessons.map((lesson) => (
          <article className="-mx-4 grid grid-cols-[5rem_1fr_auto] items-center gap-3 border-b border-slate-100 bg-white px-4 py-3" key={lesson.title}>
            <div
              className={`flex aspect-square items-center justify-center rounded-lg bg-gradient-to-br ${lesson.color} text-xs font-black uppercase tracking-[0.12em] text-white`}
            >
              {messages.learnUi.postLabel}
            </div>
            <div>
              <p className="text-sm font-black text-night">{lesson.title}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{lesson.area}</p>
            </div>
            <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-black text-night">
              {lesson.reward}
            </span>
          </article>
        ))}
      </section>
    </div>
  );
}

function LearnQuestHero({
  messages,
  mode,
  points,
  quizCount,
  videoCount,
}: {
  messages: Awaited<ReturnType<typeof getServerMessages>>;
  mode: "preview" | "signed-out" | "student";
  points: number;
  quizCount: number;
  videoCount: number;
}) {
  const lp = messages.learnPage;

  return (
    <section className="-mx-4 sm:mx-0 overflow-hidden border-b border-violet-100 bg-white sm:rounded-3xl sm:border sm:shadow-md">
      <div className="relative overflow-hidden bg-gradient-to-br from-night via-slate-900 to-indigo-950 px-5 py-7 text-white shadow-md">
        <div className="aurora-glow" />
        <div className="relative">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-300">{lp.dailyQuest}</p>
          <h2 className="mt-2 text-3xl font-black leading-tight tracking-tight">
            {mode === "student" ? lp.streakAlive : lp.microEnergy}
          </h2>
          <p className="mt-2 text-sm font-semibold leading-6 text-white/80">
            {lp.questDesc}
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <QuestStat label={lp.questStatPoints} value={points} />
            <QuestStat label={lp.questStatQuizzes} value={quizCount} />
            <QuestStat label={lp.questStatMicro} value={videoCount} />
          </div>
        </div>
      </div>
    </section>
  );
}

function QuestStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="zigo-stat-chip rounded-xl bg-white/14 px-2 py-2 backdrop-blur">
      <p className="text-lg font-black">{value}</p>
      <p className="zigo-fit-text mt-0.5 text-[0.65rem] font-black uppercase tracking-[0.08em] text-white/75">{label}</p>
    </div>
  );
}

function LearnRewardPath({
  messages,
  points,
}: {
  messages: Awaited<ReturnType<typeof getServerMessages>>;
  points: number;
}) {
  const lp = messages.learnPage;
  const path = [
    { label: lp.pathWatch, meta: "+10", done: points >= 10 },
    { label: lp.pathQuiz, meta: "+10", done: points >= 20 },
    { label: lp.pathDuel, meta: "+25", done: points >= 45 },
    { label: lp.pathKumbara, meta: lp.pathShop, done: points >= 100 },
  ];

  return (
    <section className="-mx-4 border-y border-pink-100 bg-white px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-crystal">{messages.learnUi.rewardPath}</p>
          <h2 className="mt-1 text-xl font-black text-night">{lp.earnStreakUnlock}</h2>
        </div>
        <Link className="zigo-compact-pill tap-scale zigo-cta rounded-lg text-white" href="/store">
          {messages.dashboard.student.store}
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-4 gap-2">
        {path.map((step, index) => (
          <div className="text-center" key={step.label}>
            <div className={`mx-auto flex size-12 items-center justify-center rounded-2xl text-sm font-black ${
              step.done ? "bg-gradient-to-br from-crystal to-berry text-white" : "bg-violet-50 text-crystal"
            }`}>
              {index + 1}
            </div>
            <p className="mt-2 text-xs font-black leading-tight text-night">{step.label}</p>
            <p className="mt-0.5 text-[0.65rem] font-bold leading-tight text-slate-500">{step.meta}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function LearnHubSummary({
  messages,
  points,
  quizCount,
  videoCount,
}: {
  messages: Awaited<ReturnType<typeof getServerMessages>>;
  points: number;
  quizCount: number;
  videoCount: number;
}) {
  const lp = messages.learnPage;
  const nav = messages.nav;
  const segments = [
    { href: "/micro", label: nav.micro, value: videoCount, tone: "from-crystal to-berry" },
    { href: "/learn", label: lp.hubQuizzes, value: quizCount, tone: "from-aqua to-mint" },
    { href: "/focus", label: nav.focus, value: 0, tone: "from-violet to-fuchsia" },
    { href: "/duels", label: nav.duels, value: 0, tone: "from-amber to-orange" },
    { href: "/store", label: nav.store, value: 0, tone: "from-emerald to-teal" },
  ];

  return (
    <section className="-mx-4 border-y border-violet-100 bg-gradient-to-r from-violet-50 via-pink-50 to-cyan-50 px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-crystal">{messages.learnUi.questHub}</p>
          <h2 className="mt-1 text-xl font-black text-night">{lp.hubSubtitle}</h2>
          <p className="mt-1 text-sm font-semibold text-slate-600">
            {lp.pointsReady.replace("{points}", points.toLocaleString())}
          </p>
        </div>
        <Link className="tap-scale zigo-cta tap-scale rounded-lg px-4 py-3 text-xs font-black text-white" href="/student">
          {messages.profilesPage.chipProgress}
        </Link>
      </div>
      <div className="zigo-action-grid mt-4">
        {segments.map((segment) => (
          <Link
            className={`zigo-action-chip tap-scale rounded-lg bg-gradient-to-br ${segment.tone} text-white`}
            href={segment.href}
            key={segment.label}
          >
            <span className="block text-lg font-black">{segment.value}</span>
            <span className="mt-1 block text-[0.7rem] font-black leading-tight text-white/85">{segment.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

// zigo-quick-action-primary text-white

async function StudentLearnContent({
  supabase,
  profile,
  messages,
  preferredAreaId,
  preferredQuizId,
  fromMicro,
}: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  profile: NonNullable<Awaited<ReturnType<typeof getCurrentProfile>>>;
  messages: Awaited<ReturnType<typeof getServerMessages>>;
  preferredAreaId: number | null;
  preferredQuizId: string | null;
  fromMicro: boolean;
}) {
  const l = messages.learnPage;
  const d = messages.dashboard;
  const [quizzesRaw, feed] = await Promise.all([
    getMatchedQuizzes(supabase),
    getPersonalizedFeed(supabase, profile.id),
  ]);
  const quizzes = orderQuizzesForHabitLoop(quizzesRaw ?? [], {
    preferredAreaId: Number.isFinite(preferredAreaId) ? preferredAreaId : null,
    preferredQuizId,
  });
  const videos = feed.filter((post) => Boolean(post.media_url));

  return (
    <div className="space-y-5">
      <LearnQuestHero
        messages={messages}
        mode="student"
        points={profile.total_points}
        quizCount={quizzes.length}
        videoCount={videos.length}
      />

      <LiveFocusPulse />

      {fromMicro ? (
        <section className="-mx-4 border-b border-mint/30 bg-mint/10 px-4 py-3">
          <p className="text-sm font-black text-night">{l.habitFromMicro}</p>
        </section>
      ) : null}

      <DailyMissionsCard completedMissions={[]} />

      {/* 1v1 Canlı Soru Düellosu Banner */}
      <section className="-mx-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-rose-500/15 p-4 mx-0 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md text-xl">
              ⚔️
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-black text-slate-900">1v1 Canlı Soru Düellosu</h4>
                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-wider text-white">
                  Canlı MEB
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">
                5 soruluk hızlı kapışmada bir öğrenciyle yarış, kazanan +25 Zigo Lig Puanı alsın!
              </p>
            </div>
          </div>
          <Link
            href="/duels"
            className="tap-scale inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-black text-white shadow-md transition hover:brightness-105"
          >
            <span>🔥 Düelloya Katıl</span>
          </Link>
        </div>
      </section>

      <section className="-mx-4 sm:mx-0 bg-white px-4 py-4 sm:rounded-2xl sm:border sm:shadow-xs">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-crystal">
              {l.balance}
            </p>
            <h3 className="mt-2 text-4xl font-black text-night">{profile.total_points}</h3>
            <p className="text-xs font-bold text-slate-500">{l.zigoPoints}</p>
          </div>
          <Link className="tap-scale zigo-cta tap-scale rounded-lg px-4 py-3 text-sm font-black text-white" href="/store">
            {d.student.store}
          </Link>
        </div>
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-black text-night">{l.miniQuizzes}</h3>
        {quizzes.length === 0 ? (
          <StateCard title={l.noQuizzes} description={l.noQuizzesDesc} action={<Link className="font-black text-crystal" href="/onboarding">{messages.common.updateAreas}</Link>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {quizzes.map((quiz) => <LearnQuizCard key={quiz.id} quiz={quiz} />)}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h3 className="text-xl font-black text-night">{l.microVideos}</h3>
        {videos.length === 0 ? (
          <StateCard title={l.noVideos} description={l.noVideosDesc} action={<Link className="font-black text-crystal" href="/micro">{l.openMicro}</Link>} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {videos.map((post) => <LearnVideoCard key={post.id} post={post} />)}
          </div>
        )}
      </section>
    </div>
  );
}
