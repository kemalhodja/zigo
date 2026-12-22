"use client";

import {
  ChevronLeft,
  ChevronRight,
  Crown,
  FileText,
  Gamepad2,
  PenTool,
  Sparkles,
  X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { trackEvent } from "@/lib/client/analytics";

type IntroSlide = {
  id: string;
  badge: string;
  title: string;
  description: string;
  highlights: string[];
  primaryCta: { label: string; href: string };
  secondaryCta: { label: string; href: string };
  gradient: string;
  accentText: string;
  icon: typeof PenTool;
};

const INTRO_SLIDES: IntroSlide[] = [
  {
    id: "smart-board",
    badge: "Akıllı Tahta (Beta) · 20 Dk Çözüm",
    title: "Sorunu Etiketle, Öğretmenden Videolu Çözüm Al",
    description:
      "Sınıf, ders ve konu etiketli sorunu gönder; branş öğretmeni Akıllı Tahta'da sesli ve videolu anlatımla çözsün. Hata Defterim ile sınav öncesi tekrar et.",
    highlights: ["⏱️ 20 Dk Çözüm Garantisi", "🎥 120 sn Video + Ses", "📓 Kişisel Hata Defteri"],
    primaryCta: { label: "Akıllı Tahta'yı Aç", href: "/board" },
    secondaryCta: { label: "Ücretsiz Katıl", href: "/auth?next=/onboarding" },
    gradient: "from-slate-950 via-indigo-950 to-blue-900",
    accentText: "text-cyan-300",
    icon: PenTool,
  },
  {
    id: "written-quiz",
    badge: "Quiz Arena · MEB Açık Uçlu Yazılı",
    title: "40 Dakikalık Yazılı Provası & Optik Deneme",
    description:
      "5–12. sınıf MEB ortak yazılı senaryolarıyla adım adım çalış, puanlama baremiyle kendini ölç. PDF denemelerde dijital optik forma kodlayıp anında netini gör.",
    highlights: ["📝 11 MEB Yazılı Provası", "📊 Adım Adım Rubrik", "📄 PDF Optik Arena"],
    primaryCta: { label: "Yazılı Provasına Başla", href: "/quizzes/written" },
    secondaryCta: { label: "Quiz Arena", href: "/quizzes" },
    gradient: "from-emerald-950 via-teal-900 to-slate-950",
    accentText: "text-emerald-300",
    icon: FileText,
  },
  {
    id: "focus-games",
    badge: "Canlı Odak Odası · Zeka Oyunları",
    title: "Reklamsız Odaklan, Akıllı Oyunlarla Güçlen",
    description:
      "Pomodoro odak odalarında dikkat dağıtmadan çalış; günde 2 saat (08:00–22:00) Zeka Oyunları Salonu ile refleks ve kelime becerilerini geliştir.",
    highlights: ["🚫 Sıfır Reklam", "🍅 Canlı Odak Odaları", "🧩 08:00–22:00 Oyun Salonu"],
    primaryCta: { label: "Odak Odasına Katıl", href: "/rooms?room=sessiz-odak" },
    secondaryCta: { label: "Oyunları Keşfet", href: "/games" },
    gradient: "from-violet-950 via-purple-900 to-slate-950",
    accentText: "text-violet-300",
    icon: Gamepad2,
  },
  {
    id: "zigo-plus",
    badge: "30 Gün Ücretsiz Deneme · Sıfır Reklam",
    title: "Tüm Kullanıcılara 1 Ay Ücretsiz + %50 Fırsat",
    description:
      "Öğrenci, veli, öğretmen, kurum ve yayınevleri için ilk 30 gün tüm özellikler açık! Deneme içinde ZIGO50 ile %50 indirim fırsatını yakala.",
    highlights: ["🎁 30 Gün Tam Erişim", "💸 ZIGO50 ile %50 İndirim", "👨‍🏫 Veliye Ücretsiz Ders İlanı"],
    primaryCta: { label: "Planları İncele", href: "/pricing" },
    secondaryCta: { label: "Hemen Kayıt Ol", href: "/auth?next=/onboarding" },
    gradient: "from-slate-950 via-amber-950/90 to-orange-950",
    accentText: "text-amber-300",
    icon: Crown,
  },
];

const DISMISS_STORAGE_KEY = "zigo:intro_slides_dismissed:v1";

export function ZigoIntroCarousel({
  compact = false,
  dismissible = false,
}: {
  compact?: boolean;
  dismissible?: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!dismissible) return;
    try {
      if (window.localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        setDismissed(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, [dismissible]);

  useEffect(() => {
    if (isPaused || dismissed) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % INTRO_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [isPaused, dismissed]);

  if (dismissed) return null;

  const slide = INTRO_SLIDES[activeIndex] ?? INTRO_SLIDES[0];
  const SlideIcon = slide.icon;

  const goPrev = () => {
    setActiveIndex((prev) => (prev - 1 + INTRO_SLIDES.length) % INTRO_SLIDES.length);
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev + 1) % INTRO_SLIDES.length);
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Zigo Tanıtım Slaytları"
      className={`relative overflow-hidden bg-gradient-to-br ${slide.gradient} text-white shadow-lg transition-all duration-500 ${
        compact
          ? "mx-4 md:mx-0 rounded-2xl px-5 py-5 sm:px-6 sm:py-6"
          : "px-6 py-8 md:rounded-3xl md:px-8 md:py-10"
      }`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={(e) => {
        setIsPaused(true);
        touchStartXRef.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        const startX = touchStartXRef.current;
        const endX = e.changedTouches[0]?.clientX;
        if (startX !== null && typeof endX === "number") {
          const diff = startX - endX;
          if (diff > 45) goNext();
          else if (diff < -45) goPrev();
        }
        touchStartXRef.current = null;
        setIsPaused(false);
      }}
    >
      {/* Subtle Ambient Glows */}
      <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-indigo-400/10 blur-2xl" />

      {/* Top Controls: Slide Counter & Dismiss */}
      <div className="relative z-10 flex items-center justify-between gap-2 mb-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-black uppercase tracking-wider ${slide.accentText}`}
        >
          <Sparkles className="h-3 w-3" />
          {slide.badge}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Önceki slayt"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/90 hover:bg-white/20 transition"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Sonraki slayt"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/90 hover:bg-white/20 transition"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          {dismissible && (
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tanıtım slaytlarını gizle"
              title="Gizle"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 hover:bg-white/20 transition"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Slide Content */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div className="max-w-xl space-y-2.5">
          <h2
            className={`font-black leading-tight tracking-tight ${
              compact ? "text-lg sm:text-xl" : "text-2xl sm:text-3xl"
            }`}
          >
            {slide.title}
          </h2>
          <p className={`font-medium leading-relaxed text-slate-200/90 ${compact ? "text-xs sm:text-sm" : "text-sm"}`}>
            {slide.description}
          </p>

          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {slide.highlights.map((item) => (
              <span
                key={item}
                className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white/95 backdrop-blur-xs"
              >
                {item}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
            <Link
              href={slide.primaryCta.href}
              onClick={() => trackEvent("preview_cta_clicked", { spot: slide.id })}
              className={`tap-scale inline-flex items-center justify-center rounded-xl bg-white font-black text-slate-950 shadow-md transition hover:brightness-105 ${
                compact ? "px-4 py-2 text-xs" : "px-5 py-2.5 text-sm"
              }`}
            >
              {slide.primaryCta.label}
            </Link>
            <Link
              href={slide.secondaryCta.href}
              className={`tap-scale inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 font-black text-white transition hover:bg-white/20 ${
                compact ? "px-4 py-2 text-xs" : "px-5 py-2.5 text-sm"
              }`}
            >
              {slide.secondaryCta.label}
            </Link>
          </div>
        </div>

        {/* Visual Icon Badge on Desktop */}
        <div className="hidden md:flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-white/15 bg-white/10 backdrop-blur-md shadow-inner">
          <SlideIcon className={`h-11 w-11 ${slide.accentText}`} />
        </div>
      </div>

      {/* Slide Dots */}
      <div className="relative z-10 mt-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {INTRO_SLIDES.map((s, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Slayt ${idx + 1}: ${s.title}`}
                className={`h-2 rounded-full transition-all ${
                  active ? "w-7 bg-white" : "w-2 bg-white/35 hover:bg-white/60"
                }`}
              />
            );
          })}
        </div>
        <span className="text-[11px] font-bold text-white/60 tabular-nums">
          {activeIndex + 1} / {INTRO_SLIDES.length}
        </span>
      </div>
    </section>
  );
}
