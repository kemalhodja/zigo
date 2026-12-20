"use client";

import { ArrowLeft, Check, Download, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const LOGOS = [
  {
    id: "kinetic-spark",
    title: "1. Dinamik Kıvılcım (The Kinetic Spark)",
    subtitle: "Modern SaaS, Hız & Kutup Yıldızı",
    badge: "Önerilen",
    badgeColor: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    description:
      "Zigo'nun enerjik öğrenme dünyasını temsil eden aerodinamik 'Z' kıvrımı ve sağ üst köşede başarıyı hedefleyen parlayan 'Öğrenme Kıvılcımı'. Mobil app ve store için ideal.",
    file: "/logos/logo-kinetic-spark.svg",
    bgClass: "bg-slate-950",
  },
  {
    id: "infinite-flow",
    title: "2. Kesintisiz Akış (The Infinite Flow)",
    subtitle: "Öğrenci, Öğretmen & Veli Bağı",
    badge: "Dinamik Dark Mode",
    badgeColor: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30",
    description:
      "Öğrenci, öğretmen ve veli arasındaki kesintisiz iletişimi ve bilgi köprüsünü simgeleyen neon kurdele kıvrımı ve bağlantı düğümleri.",
    file: "/logos/logo-infinite-flow.svg",
    bgClass: "bg-[#0B0F19]",
  },
  {
    id: "prism-layers",
    title: "3. Geometrik Katmanlar (The Prism Layers)",
    subtitle: "Temel, Rehberlik & Akademik Zirve",
    badge: "Minimal & Kurumsal",
    badgeColor: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
    description:
      "Temel basamak (öğrencinin başlangıcı), diyagonal köprü (öğretmenin rehberliği) ve üst taç (başarı ve sınav hedefleri). Açık zemin ve basılı materyal uyumlu.",
    file: "/logos/logo-prism-layers.svg",
    bgClass: "bg-slate-100",
  },
];

export default function LogosPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLink = (file: string, id: string) => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.origin + file);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-10">
      <div className="max-w-6xl mx-auto space-y-10">
        
        {/* Navigation & Header */}
        <div className="space-y-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-white transition-colors bg-white/5 px-3 py-1.5 rounded-full border border-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Ana Sayfaya Dön
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-wider mb-2">
                <Sparkles className="h-3.5 w-3.5" />
                Zigo Brand Identity System
              </div>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white">
                Zigo Logo Tasarımları
              </h1>
              <p className="text-slate-400 text-sm md:text-base mt-1 max-w-2xl">
                Zigo için tasarlanan 3 özgün ve modern logo SVG formatında oluşturuldu. Her biri yüksek çözünürlüklü ve ölçeklenebilirdir.
              </p>
            </div>
          </div>
        </div>

        {/* 3 Logo Kartı */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {LOGOS.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-3xl border border-slate-800 bg-slate-900/70 p-6 backdrop-blur-xl hover:border-slate-700 transition shadow-xl group"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${item.badgeColor}`}
                  >
                    {item.badge}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">SVG 512x512</span>
                </div>

                {/* Görsel Önizleme */}
                <div
                  className={`w-full aspect-square rounded-2xl flex items-center justify-center p-8 border border-slate-800/80 shadow-inner relative overflow-hidden group-hover:scale-[1.02] transition-transform ${item.bgClass}`}
                >
                  <Image
                    src={item.file}
                    alt={item.title}
                    width={176}
                    height={176}
                    unoptimized
                    className="w-44 h-44 drop-shadow-2xl transition-transform group-hover:rotate-1"
                  />
                </div>

                <div>
                  <h3 className="text-lg font-black text-white">{item.title}</h3>
                  <p className="text-xs text-blue-400 font-semibold mt-0.5">{item.subtitle}</p>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>

              {/* Aksiyonlar */}
              <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-2">
                <a
                  href={item.file}
                  download
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-white text-slate-950 font-bold text-xs py-2.5 px-3 hover:bg-slate-200 transition shadow"
                >
                  <Download className="h-3.5 w-3.5" />
                  İndir (.svg)
                </a>
                <button
                  onClick={() => handleCopyLink(item.file, item.id)}
                  className="flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white p-2.5 text-xs transition border border-white/10"
                  title="SVG Linkini Kopyala"
                >
                  {copiedId === item.id ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <span className="text-[11px] font-mono px-1">Kopyala</span>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Canlı Boyut Testleri (App Shell / Favicon / Header) */}
        <div className="rounded-3xl border border-slate-800 bg-slate-900/40 p-6 md:p-8 space-y-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-xl font-black text-white">
              📱 Gerçek Kullanım Senaryoları & Boyut Testleri
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Farklı ekran ve arayüz ortamlarında logonun okunabilirliği ve etkisi:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {/* 1. Header / Navbar Testi */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <span className="text-xs font-bold text-slate-400">Üst Bar / Header (36px)</span>
              <div className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
                <Image src="/logos/logo-kinetic-spark.svg" alt="Kinetic" width={32} height={32} unoptimized className="w-8 h-8 rounded-lg" />
                <span className="text-xl font-black tracking-tight text-white">Zigo</span>
                <span className="ml-auto text-[10px] font-bold bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">
                  Plus
                </span>
              </div>
            </div>

            {/* 2. Mobil App İkonu */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <span className="text-xs font-bold text-slate-400">Mobil / PWA İkonu (64px)</span>
              <div className="flex items-center justify-center gap-4 bg-white/5 p-3 rounded-xl border border-white/10">
                <div className="text-center">
                  <Image src="/logos/logo-kinetic-spark.svg" alt="Icon 1" width={56} height={56} unoptimized className="w-14 h-14 rounded-2xl shadow-lg" />
                  <span className="text-[10px] text-slate-400 block mt-1">Konsept 1</span>
                </div>
                <div className="text-center">
                  <Image src="/logos/logo-infinite-flow.svg" alt="Icon 2" width={56} height={56} unoptimized className="w-14 h-14 rounded-2xl shadow-lg" />
                  <span className="text-[10px] text-slate-400 block mt-1">Konsept 2</span>
                </div>
                <div className="text-center">
                  <Image src="/logos/logo-prism-layers.svg" alt="Icon 3" width={56} height={56} unoptimized className="w-14 h-14 rounded-2xl shadow-lg" />
                  <span className="text-[10px] text-slate-400 block mt-1">Konsept 3</span>
                </div>
              </div>
            </div>

            {/* 3. Beyaz Zemin Kontrastı */}
            <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-3">
              <span className="text-xs font-bold text-slate-400">Açık Tema / Beyaz Zemin</span>
              <div className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <Image src="/logos/logo-prism-layers.svg" alt="Prism" width={32} height={32} unoptimized className="w-8 h-8 rounded-lg" />
                  <span className="text-xl font-black tracking-tight text-slate-900">Zigo</span>
                </div>
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                  Öğretmen
                </span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
