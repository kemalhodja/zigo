"use client";

import Link from "next/link";
import React, { useState } from "react";

import { CreatorSubscribersListModal } from "@/components/creator-subscribers-list-modal";

export interface CreatorSubscriptionStudioCardProps {
  creatorId: string;
  enabled: boolean;
  price: number;
  totalSubscribers: number;
  estimatedMonthlyRevenue: number;
  currency?: string;
  perks?: string | null;
}

export function CreatorSubscriptionStudioCard({
  creatorId,
  enabled,
  price,
  totalSubscribers,
  estimatedMonthlyRevenue,
  currency = "TRY",
}: CreatorSubscriptionStudioCardProps) {
  const currencySymbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : "₺";
  const [copied, setCopied] = useState(false);

  async function handleCopyLink() {
    try {
      const shareUrl = `${window.location.origin}/profile/${creatorId}?subscribe=1`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(20);
      }
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Ignored
    }
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-purple-200/80 bg-gradient-to-br from-purple-950 via-slate-950 to-indigo-950 p-5 text-white shadow-lg sm:p-6">
      {/* Decorative background glow */}
      <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-purple-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -left-16 -bottom-16 size-48 rounded-full bg-indigo-600/20 blur-3xl" />

      {/* Header */}
      <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-xl shadow-md ring-2 ring-amber-300/40">
            👑
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black tracking-tight text-white sm:text-lg">
                Üretici Abonelik Merkezi
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.62rem] font-black uppercase tracking-wider ${
                  enabled
                    ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                    : "bg-slate-700/60 text-slate-300 ring-1 ring-slate-600"
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    enabled ? "animate-pulse bg-emerald-400" : "bg-slate-400"
                  }`}
                />
                {enabled ? "Aktif" : "Pasif"}
              </span>
            </div>
            <p className="text-xs font-semibold text-purple-200/80">
              {enabled
                ? "Öğrencileriniz aylık abonelikle özel içeriklerinize erişiyor."
                : "Abonelik seçeneğini aktif ederek özel içeriklerinizden düzenli gelir elde edin."}
            </p>
          </div>
        </div>

        <Link
          className="tap-scale self-start rounded-xl border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-black text-white backdrop-blur transition hover:bg-white/20 sm:self-auto"
          href="/profile/edit#creator-subscription"
        >
          ⚙️ Ayarlar
        </Link>
      </div>

      {/* Metrics Row */}
      <div className="relative mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-center sm:gap-4 sm:p-4">
        <div>
          <p className="text-lg font-black text-white sm:text-2xl">
            {totalSubscribers.toLocaleString("tr-TR")}
          </p>
          <p className="text-[0.68rem] font-bold uppercase tracking-wider text-purple-300">
            Toplam Abone
          </p>
        </div>
        <div className="border-x border-white/10 px-1">
          <p className="text-lg font-black text-amber-300 sm:text-2xl">
            {currencySymbol}{price}
            <span className="text-[0.65rem] font-bold text-white/70">/ay</span>
          </p>
          <p className="text-[0.68rem] font-bold uppercase tracking-wider text-purple-300">
            Abonelik Ücreti
          </p>
        </div>
        <div>
          <p className="text-lg font-black text-emerald-300 sm:text-2xl">
            {currencySymbol}{estimatedMonthlyRevenue.toLocaleString("tr-TR")}
          </p>
          <p className="text-[0.68rem] font-bold uppercase tracking-wider text-purple-300">
            Tahmini Aylık
          </p>
        </div>
      </div>

      {/* Action / Guidance Section */}
      <div className="relative mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        {enabled ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                className="tap-scale inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 px-4 py-2 text-xs font-black text-slate-950 shadow-md hover:from-amber-300 hover:to-amber-500 active:scale-95"
                href="/create?mode=post"
              >
                <span>👑</span>
                <span>Abonelere Özel İçerik Paylaş</span>
              </Link>
              <Link
                className="tap-scale inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-purple-900/40 px-3.5 py-2 text-xs font-black text-purple-200 hover:bg-purple-900/60"
                href={`/profile/${creatorId}?tab=subscribers`}
              >
                <span>👀</span>
                <span>Özel Sekmemi Gör</span>
              </Link>
              <CreatorSubscribersListModal
                creatorId={creatorId}
                triggerButton={
                  <button
                    className="tap-scale inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-purple-900/40 px-3.5 py-2 text-xs font-black text-purple-200 hover:bg-purple-900/60"
                    type="button"
                  >
                    <span>👥</span>
                    <span>Abone Listesi ({totalSubscribers})</span>
                  </button>
                }
              />
              <button
                className="tap-scale inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-purple-900/40 px-3.5 py-2 text-xs font-black text-purple-200 hover:bg-purple-900/60"
                onClick={handleCopyLink}
                type="button"
              >
                <span>{copied ? "✅" : "📋"}</span>
                <span>{copied ? "Link Kopyalandı!" : "Abonelik Linki"}</span>
              </button>
            </div>
            <p className="text-[0.68rem] font-semibold text-purple-300/70">
              * Aboneleriniz tüm özel soru ve derslerinizi anında görür.
            </p>
          </>
        ) : (
          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-purple-200">
              Aboneliklerinizi açarak öğrencilerinize özel soru çözümleri, ders özetleri ve VIP içerikler sunabilirsiniz.
            </p>
            <Link
              className="tap-scale shrink-0 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2 text-center text-xs font-black text-slate-950 shadow-md hover:from-amber-300 hover:to-amber-400 active:scale-95"
              href="/profile/edit#creator-subscription"
            >
              👑 Aboneliği Şimdi Başlat
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
