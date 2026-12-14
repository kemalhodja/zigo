"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";

import { GooglePlayBadge } from "@/components/google-play-badge";

export function SeoFooter() {
  const pathname = usePathname();

  // Tam ekran video / reels veya hikaye modunda footer'ı gizle
  if (
    pathname.startsWith("/sparks") ||
    pathname.startsWith("/micro") ||
    pathname.startsWith("/stories")
  ) {
    return null;
  }

  return (
    <footer
      role="contentinfo"
      className="mt-12 border-t border-slate-200/80 bg-white/95 text-slate-600 backdrop-blur-sm"
    >
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Core Navigation & Legal Links */}
        <div className="grid grid-cols-2 gap-8 md:grid-cols-3 lg:gap-12">
          {/* Kolon 1: Öğrenme & Keşfet */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-night">
              🎯 Zigo Deneyimi
            </h4>
            <ul className="space-y-2 text-xs font-semibold">
              <li>
                <Link href="/rooms?room=sessiz-odak" className="transition hover:text-indigo-600">
                  Canlı Odak Odaları
                </Link>
              </li>
              <li>
                <Link href="/explore" className="transition hover:text-indigo-600">
                  Doğrulanmış Öğretmen Akışı
                </Link>
              </li>
              <li>
                <Link href="/questions" className="transition hover:text-indigo-600">
                  Soru - Cevap Topluluğu
                </Link>
              </li>
              <li>
                <Link href="/games" className="transition hover:text-indigo-600">
                  Zeka Oyunları Salonu
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolon 2: Kurumsal & Güvenlik */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-night">
              🛡️ Kurumsal & Yasal
            </h4>
            <ul className="space-y-2 text-xs font-semibold">
              <li>
                <Link href="/about" className="transition hover:text-indigo-600">
                  Hakkımızda & Vizyonumuz
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="transition hover:text-indigo-600">
                  Zigo Plus Abonelik & Fiyatlar
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="transition hover:text-indigo-600">
                  Gizlilik Politikası
                </Link>
              </li>
              <li>
                <Link href="/legal/terms" className="transition hover:text-indigo-600">
                  Kullanım Koşulları
                </Link>
              </li>
              <li>
                <Link href="/legal/kvkk" className="transition hover:text-indigo-600">
                  KVKK Aydınlatma Metni
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolon 3: Mobil Uygulama */}
          <div className="col-span-2 md:col-span-1 space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-night">
              📱 Zigo Mobil
            </h4>
            <p className="text-xs font-medium text-slate-500">
              Android uygulamasını Google Play Store&apos;dan ücretsiz indir.
            </p>
            <GooglePlayBadge size="sm" />
          </div>
        </div>

        {/* İkincil Araçlar: Puan Hesaplama & Resmi Portallar */}
        <details className="mt-8 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
          <summary className="cursor-pointer select-none text-xs font-black text-slate-700 hover:text-night">
            📐 İkincil Araçlar: Puan Hesaplama & Resmi Eğitim Portalları
          </summary>
          <div className="mt-4 grid grid-cols-1 gap-6 border-t border-slate-200/70 pt-4 sm:grid-cols-2">
            <div className="space-y-2">
              <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Puan Hesaplama & Rehberler
              </h5>
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
                <li>
                  <Link href="/lgs-puan-hesaplama" className="transition hover:text-indigo-600">
                    2026 LGS Puan Hesaplama
                  </Link>
                </li>
                <li>
                  <Link href="/yks-puan-hesaplama" className="transition hover:text-indigo-600">
                    2026 YKS (TYT-AYT) & OBP
                  </Link>
                </li>
                <li>
                  <Link href="/exams" className="transition hover:text-indigo-600">
                    Sınav Sezonu & Geri Sayım
                  </Link>
                </li>
                <li>
                  <Link href="/konular" className="transition hover:text-indigo-600">
                    LGS & YKS Konu Rehberi
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h5 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Resmi Eğitim Portalları
              </h5>
              <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
                <li>
                  <a
                    href="https://e-okul.meb.gov.tr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-emerald-600"
                  >
                    <span>e-Okul (MEB)</span>
                    <span className="text-[10px] text-slate-400">↗</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://yokatlas.yok.gov.tr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-blue-600"
                  >
                    <span>YÖK Atlas</span>
                    <span className="text-[10px] text-slate-400">↗</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://ogmmateryal.eba.gov.tr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-violet-600"
                  >
                    <span>OGM Materyal</span>
                    <span className="text-[10px] text-slate-400">↗</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://www.osym.gov.tr/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-amber-600"
                  >
                    <span>ÖSYM</span>
                    <span className="text-[10px] text-slate-400">↗</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </details>

        {/* Alt Telif & Bilgi Bandı */}
        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-slate-200/60 pt-5 text-center text-xs text-slate-500 sm:flex-row">
          <p className="font-medium">
            © {new Date().getFullYear()} Zigo Eğitim Teknolojileri A.Ş. Tüm hakları saklıdır.
          </p>
          <p className="text-[11px]">
            Odak odası ve doğrulanmış öğretmen topluluğu
          </p>
        </div>
      </div>
    </footer>
  );
}

