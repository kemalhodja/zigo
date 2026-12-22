"use client";

import Image from "next/image";
import Link from "next/link";

import type { PublicPreviewTeacherPost } from "@/app/_components/home/data";
import { MobileMenuTriggerButton } from "@/components/desktop-sidebar";
import { ZigoIntroCarousel } from "@/components/home/zigo-intro-carousel";
import { ZigoRoleShowcase } from "@/components/home/zigo-role-showcase";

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
        <div className="flex items-center gap-2">
          <MobileMenuTriggerButton />
          <Link href="/" className="zigo-wordmark text-night">
            Zigo
          </Link>
        </div>
        <Link
          href="/auth"
          className="tap-scale rounded-xl bg-[#0047FF] px-3.5 py-1.5 text-xs font-black text-white shadow-xs transition hover:bg-[#003be0]"
        >
          Giriş Yap
        </Link>
      </div>

      {/* Zigo Interactive Intro Slides */}
      <ZigoIntroCarousel />

      {/* Why Zigo Value Pillars Strip */}
      <section aria-label="Zigo Öne Çıkanlar" className="px-4 md:px-0">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              emoji: "🚫",
              title: "%100 Reklamsız",
              desc: "Dikkat dağıtan reklam yok; yalnızca odaklı eğitim.",
            },
            {
              emoji: "⏱️",
              title: "20 Dk Tahta Çözümü",
              desc: "Etiketli sorunu sor, sesli ve videolu çözüm al.",
            },
            {
              emoji: "📝",
              title: "MEB Yazılı & Quiz",
              desc: "Açık uçlu yazılı provası, barem ve optik arena.",
            },
            {
              emoji: "🎁",
              title: "30 Gün Tam Deneme",
              desc: "1 ay ücretsiz + denemede ZIGO50 ile %50 fırsat.",
            },
          ].map((pill) => (
            <div
              key={pill.title}
              className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs"
            >
              <div className="text-lg">{pill.emoji}</div>
              <p className="mt-1 text-xs font-black text-night">{pill.title}</p>
              <p className="mt-0.5 text-[11px] font-medium leading-snug text-slate-500">
                {pill.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Role Selector & Role Features */}
      <ZigoRoleShowcase />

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
