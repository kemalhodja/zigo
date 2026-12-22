"use client";

import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  GraduationCap,
  MonitorPlay,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type ShowcaseRoleKey =
  | "student"
  | "teacher"
  | "parent"
  | "education_institution"
  | "education_platform"
  | "publisher";

type RoleShowcaseConfig = {
  key: ShowcaseRoleKey;
  label: string;
  headline: string;
  subtitle: string;
  badge: string;
  gradient: string;
  icon: typeof GraduationCap;
  features: Array<{ title: string; detail: string }>;
  ctaLabel: string;
};

const ROLE_SHOWCASES: RoleShowcaseConfig[] = [
  {
    key: "student",
    label: "Öğrenci",
    headline: "Sınavlara Hazırlan, Sorularını 20 Dk'da Çözdür",
    subtitle: "LGS, YKS ve okul yazılıları için reklamsız, odaklı öğrenme alanı.",
    badge: "İlk 30 Gün Ücretsiz · Günde 2 Saat Zeka Oyunu",
    gradient: "from-violet-600 to-fuchsia-600",
    icon: GraduationCap,
    features: [
      {
        title: "Akıllı Tahta (Beta) & Hata Defterim",
        detail: "Sınıf, ders ve konu etiketli soru sor; öğretmenden sesli/videolu çözüm al ve tekrar et.",
      },
      {
        title: "MEB Açık Uçlu Yazılı & Quiz Arena",
        detail: "40 dk yazılı provası, puanlama baremi ve PDF optik denemelerle netlerini ölç.",
      },
      {
        title: "Canlı Odak Odası & Pomodoro",
        detail: "Dikkat dağıtmadan çalış, günlük serini koru ve Zigo Puan biriktir.",
      },
      {
        title: "Zeka Oyunları Salonu (08:00–22:00)",
        detail: "Aktif deneme ve Zigo Plus ile günde 2 saat zeka oyunları (gece kilit korumalı).",
      },
    ],
    ctaLabel: "Öğrenci Olarak Başla",
  },
  {
    key: "teacher",
    label: "Öğretmen",
    headline: "Soruları Tahtada Çöz, Özel Ders Talepleri Al",
    subtitle: "Branşında uzmanlığını göster, güven rozeti kazan ve yeni öğrencilere ulaş.",
    badge: "İlk 30 Gün Ücretsiz · ZIGO50 ile %50 Fırsat",
    gradient: "from-amber-500 to-orange-600",
    icon: Sparkles,
    features: [
      {
        title: "Akıllı Tahta Video & Ses Çözüm Stüdyosu",
        detail: "120 sn'ye kadar duraklat/devam et destekli çözüm kaydet; tek tıkla Keşfet'e paylaş.",
      },
      {
        title: "Özel Ders Talepleri & Teklif Verme",
        detail: "Velilerin açtığı özel ders ilanlarını incele, teklif gönder ve iletişime geç.",
      },
      {
        title: "MEB Açık Uçlu Yazılı & Quiz Stüdyosu",
        detail: "Kazanım kodlu yazılı sınavlar ve çoktan seçmeli testler oluştur.",
      },
      {
        title: "Sınırsız Gönderi & Harici Ders Linkleri",
        detail: "30 sn tanıtım videoları ve YouTube/Vimeo ders bağlantılarını paylaş.",
      },
    ],
    ctaLabel: "Öğretmen Olarak Başla",
  },
  {
    key: "parent",
    label: "Veli",
    headline: "Çocuğunun Gelişimini İzle, Ücretsiz Ders İlanı Aç",
    subtitle: "Güvenli, reklamsız eğitim takibi ve doğrulanmış öğretmenlerle birebir iletişim.",
    badge: "Özel Ders İlanı Her Zaman Ücretsiz",
    gradient: "from-cyan-500 to-teal-600",
    icon: Users,
    features: [
      {
        title: "Her Zaman Ücretsiz Özel Ders İlanı",
        detail: "Deneme süresi sonrasında da haftada her dersten 1 ücretsiz özel ders ilanı aç.",
      },
      {
        title: "Canlı Odak & Yazılı Takibi",
        detail: "Çocuğunun günlük çalışma süresini, quiz ve yazılı performansını gör.",
      },
      {
        title: "Oyun & Mağaza Kontrolü",
        detail: "Zeka oyunları sınırını ve Zigo Mağaza ödül taleplerini onayla.",
      },
      {
        title: "Gizlilik & Sıfır Reklam Güvencesi",
        detail: "Öğrenci gönderileri Keşfet'e düşmez; yalnızca güvenli aile/takip çevresinde kalır.",
      },
    ],
    ctaLabel: "Veli Olarak Başla",
  },
  {
    key: "education_institution",
    label: "Eğitim Kurumu",
    headline: "Okul veya Kurs Merkezini Dijitalde Büyüt",
    subtitle: "Kurum vitrini, toplu öğrenci/öğretmen takibi ve kurumsal analitik.",
    badge: "İlk 30 Gün Tam Özellikli Ücretsiz Deneme",
    gradient: "from-indigo-500 to-cyan-600",
    icon: Building2,
    features: [
      {
        title: "Kurumsal Vitrin & Resmi Rozet",
        detail: "Kurumunun başarılarını, branş kadrosunu ve tanıtımlarını öne çıkar.",
      },
      {
        title: "Toplu Kullanıcı & Sınıf Yönetimi",
        detail: "Öğretmen, öğrenci ve veli hesaplarını tek kurumsal çatı altında takip et.",
      },
      {
        title: "Match-Feed Branş Dağıtımı",
        detail: "Eğitim içeriklerini doğru sınıf ve sınav hedefindeki öğrencilere ulaştır.",
      },
      {
        title: "Kurumsal Analitik & Raporlama",
        detail: "Etkileşim, çalışma ve içerik performansını düzenli raporlarla izle.",
      },
    ],
    ctaLabel: "Kurum Olarak Başla",
  },
  {
    key: "education_platform",
    label: "Eğitim Platformu",
    headline: "Dijital Kurslarını ve Müfredatını Öğrencilerle Buluştur",
    subtitle: "Online akademi ve eğitim platformları için hedefli erişim ve abone dönüşümü.",
    badge: "İlk 30 Gün Ücretsiz · %50 İndirim Fırsatı",
    gradient: "from-fuchsia-500 to-pink-600",
    icon: MonitorPlay,
    features: [
      {
        title: "Dijital Platform Vitrini",
        detail: "Kurs paketlerini, video serilerini ve müfredat içeriklerini sergile.",
      },
      {
        title: "Harici Platform Yönlendirmesi",
        detail: "30 sn tanıtım videolarıyla ilgi çek, uzun dersler için kendi platformuna yönlendir.",
      },
      {
        title: "Sınav & Sınıf Hedefleme",
        detail: "LGS, YKS ve ara sınıf öğrencilerine branş bazlı doğrudan eriş.",
      },
      {
        title: "Sınırsız İçerik & İstatistik",
        detail: "Zigo Plus ile günlük paylaşım limiti olmadan içerik yayınla.",
      },
    ],
    ctaLabel: "Platform Olarak Başla",
  },
  {
    key: "publisher",
    label: "Yayınevi",
    headline: "Soru Bankalarını ve Dijital Yayınlarını Tanıt",
    subtitle: "Yayınevleri için örnek soru çözümleri, Quiz Arena testleri ve marka görünürlüğü.",
    badge: "İlk 30 Gün Ücretsiz · ZIGO50 Fırsatı",
    gradient: "from-emerald-500 to-teal-600",
    icon: BookOpen,
    features: [
      {
        title: "Yayınevi Vitrini & Katalog Görünürlüğü",
        detail: "Yeni çıkan kitaplarını ve soru bankalarını doğrudan öğrencilere ve öğretmenlere tanıt.",
      },
      {
        title: "Örnek Test & Quiz Entegrasyonu",
        detail: "Kitaplarından örnek soruları Quiz Arena'da etkileşimli teste dönüştür.",
      },
      {
        title: "Görsel & Kısa Video Çözümler",
        detail: "Yeni nesil soru çözümlerini Keşfet akışında paylaş.",
      },
      {
        title: "Performans & Etkileşim Takibi",
        detail: "Hangi sınıf ve derslerde daha çok ilgi gördüğünü anlık izle.",
      },
    ],
    ctaLabel: "Yayınevi Olarak Başla",
  },
];

export function ZigoRoleShowcase() {
  const [selectedKey, setSelectedKey] = useState<ShowcaseRoleKey>("student");
  const activeRole = ROLE_SHOWCASES.find((r) => r.key === selectedKey) ?? ROLE_SHOWCASES[0];
  const RoleIcon = activeRole.icon;

  return (
    <section
      aria-label="Zigo Rol Seçimi ve Özellikler"
      className="px-4 md:px-0"
    >
      <div className="rounded-3xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-4">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wider text-[#0047FF]">
              Senin İçin Zigo
            </p>
            <h2 className="text-lg sm:text-xl font-black text-night">
              Rolünü Seç, Özelliklerini Keşfet
            </h2>
          </div>
          <Link
            href="/pricing"
            className="text-xs font-black text-slate-500 hover:text-[#0047FF] transition"
          >
            Tüm Planları Karşılaştır →
          </Link>
        </div>

        {/* Role Selector Tabs */}
        <div
          role="tablist"
          aria-label="Hesap Rolleri"
          className="flex gap-1.5 overflow-x-auto pb-2 no-scrollbar"
        >
          {ROLE_SHOWCASES.map((role) => {
            const isSelected = role.key === activeRole.key;
            const Icon = role.icon;
            return (
              <button
                key={role.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
                    try {
                      navigator.vibrate(6);
                    } catch {
                      // Ignore haptic error
                    }
                  }
                  setSelectedKey(role.key);
                }}
                className={`tap-scale inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-black transition ${
                  isSelected
                    ? `bg-gradient-to-r ${role.gradient} text-white shadow-sm`
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{role.label}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Role Feature Details */}
        <div className="mt-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200/80 pb-4">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr ${activeRole.gradient} text-white shadow-sm`}
              >
                <RoleIcon className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-white border border-slate-200 px-2.5 py-0.5 text-[10px] font-black text-slate-700">
                  {activeRole.badge}
                </span>
                <h3 className="mt-1 text-base sm:text-lg font-black text-night">
                  {activeRole.headline}
                </h3>
                <p className="text-xs font-medium text-slate-600">{activeRole.subtitle}</p>
              </div>
            </div>

            <Link
              href={`/auth?next=/onboarding&role=${activeRole.key}`}
              className={`tap-scale inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r ${activeRole.gradient} px-5 py-2.5 text-xs font-black text-white shadow-sm hover:brightness-105 transition`}
            >
              <span>{activeRole.ctaLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {activeRole.features.map((feat) => (
              <div
                key={feat.title}
                className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-white p-3"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-xs font-black text-night">{feat.title}</p>
                  <p className="mt-0.5 text-[11px] font-medium leading-relaxed text-slate-600">
                    {feat.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
