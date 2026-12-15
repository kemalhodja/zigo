"use client";

import Image from "next/image";
import Link from "next/link";

import type { PublicPreviewTeacherPost } from "@/app/_components/home/data";
import { trackEvent } from "@/lib/client/analytics";

const FALLBACK_POSTS: PublicPreviewTeacherPost[] = [
  {
    id: "fallback-teacher-1",
    authorName: "Ayşe H.",
    authorRole: "Branş Öğretmeni",
    area: "TYT Matematik",
    title: "Denklem Çözerken İşaret Hatasını Bitiren 25 Saniye Kuralı",
    caption: "Terim taşırken köşeye küçük ok çiz; 1 hafta içinde işlem hatası neredeyse sıfıra iner.",
    mediaUrl: null,
    avatarUrl: null,
    likes: 248,
    comments: 36,
  },
  {
    id: "fallback-teacher-2",
    authorName: "Kerem H.",
    authorRole: "Branş Öğretmeni",
    area: "AYT Fizik",
    title: "Atışlarda Zaman Tasarrufu Sağlayan 5-15-25 Yöntemi",
    caption: "Her saniye alınan yolları oranlayarak formül ezberlemeden 10 saniyede sonuca ulaşın.",
    mediaUrl: null,
    avatarUrl: null,
    likes: 189,
    comments: 24,
  },
];

export function PublicPreviewFeed({ posts = [] }: { posts?: PublicPreviewTeacherPost[] }) {
  const feedPosts = posts.length > 0 ? posts : FALLBACK_POSTS;

  return (
    <div className="flex flex-col gap-5 pb-6">
      {/* Mobile Guest Top Bar (Header in AppShell is hidden on "/" for mobile) */}
      <div
        className="md:hidden sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 pb-2.5 backdrop-blur-xl"
        style={{ paddingTop: "max(10px, env(safe-area-inset-top, 10px))" }}
      >
        <Link href="/" className="zigo-wordmark text-night">
          Zigo
        </Link>
        <Link
          href="/auth"
          className="tap-scale rounded-xl bg-[#0047FF] px-3.5 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-[#003be0]"
        >
          Giriş Yap
        </Link>
      </div>

      {/* Focused Single Core Value Hero: Focus Room + Verified Teacher Feed */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-violet-950 px-6 py-10 text-white md:rounded-3xl md:px-8 md:py-11 shadow-lg">
        <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-violet-500/15 blur-2xl" />

        <div className="relative z-10 max-w-xl space-y-4">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-emerald-300">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
            Canlı Odak Odası · Branş Öğretmenleri
          </span>

          <h1 className="text-2xl font-black leading-tight tracking-tight sm:text-3xl">
            Odaklan, branş öğretmenlerinden öğren.
          </h1>

          <p className="text-sm font-medium leading-relaxed text-slate-300">
            Canlı odak bloklarında dikkat dağıtmadan çalış; alanında branş öğretmenlerinin güncel ders notları ve örnek çözümleriyle ilerle.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/rooms?room=sessiz-odak"
              onClick={() => trackEvent("preview_cta_clicked", { spot: "focus_room" })}
              className="tap-scale inline-flex items-center justify-center rounded-2xl bg-white px-6 py-3 text-sm font-black text-indigo-700 shadow-lg transition hover:brightness-105"
            >
              Odak Odasına Katıl
            </Link>
            <Link
              href="/auth?next=/onboarding"
              onClick={() => trackEvent("preview_cta_clicked", { spot: "hero" })}
              className="tap-scale inline-flex items-center justify-center rounded-2xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-black text-white transition hover:bg-white/15"
            >
              Ücretsiz Katıl
            </Link>
          </div>
        </div>
      </section>

      {/* Verified Teacher Feed */}
      <section className="px-4 md:px-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-night sm:text-base">
              Öğretmen Akışı
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Müfredata uygun güncel ders notları ve çözümler
            </p>
          </div>
          <Link
            href="/explore"
            className="shrink-0 text-xs font-black text-[#0047FF] hover:underline"
          >
            Tümünü Keşfet →
          </Link>
        </div>

        <div className="space-y-4">
          {feedPosts.map((post, index) => (
            <article
              key={post.id}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs"
            >
              <div className="flex items-center justify-between gap-3 px-4 pt-4">
                <div className="flex min-w-0 items-center gap-3">
                  {post.avatarUrl ? (
                    <Image
                      src={post.avatarUrl}
                      alt={post.authorName}
                      width={36}
                      height={36}
                      className="h-9 w-9 shrink-0 rounded-full object-cover border border-slate-200"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-black text-white">
                      {post.authorName.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-night">
                      {post.authorName} <span className="text-[#0047FF]">✓</span>
                    </p>
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      {post.authorRole}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                  {post.area}
                </span>
              </div>

              <div className="px-4 py-3">
                {post.title ? (
                  <h3 className="text-sm font-black text-night">{post.title}</h3>
                ) : null}
                {post.caption ? (
                  <p className="mt-1 text-sm leading-6 text-slate-700">{post.caption}</p>
                ) : null}
              </div>

              {post.mediaUrl ? (
                <Link href={`/post/${post.id}`} className="block border-y border-slate-100 bg-slate-50">
                  <Image
                    src={post.mediaUrl}
                    alt={post.title || post.area}
                    width={1080}
                    height={1080}
                    sizes="(max-width: 640px) 100vw, 640px"
                    className="w-full max-h-[480px] aspect-square object-contain mx-auto"
                    priority={index === 0}
                  />
                </Link>
              ) : null}

              <div className="flex items-center justify-between px-4 py-3 text-xs font-bold text-slate-500">
                <div className="flex items-center gap-4">
                  <span>❤️ {post.likes}</span>
                  <span>💬 {post.comments}</span>
                </div>
                <Link href={`/post/${post.id}`} className="text-[#0047FF] hover:underline">
                  İncele
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
