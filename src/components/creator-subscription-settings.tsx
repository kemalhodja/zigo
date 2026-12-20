"use client";

import React, { useState } from "react";

import { CreatorSubscribersListModal } from "@/components/creator-subscribers-list-modal";
import { DEFAULT_CREATOR_PERKS } from "@/lib/domain/creator-subscription";

export interface CreatorSubscriptionSettingsProps {
  creatorId?: string;
  initialEnabled?: boolean;
  initialPrice?: number;
  initialPerks?: string | null;
  totalSubscribers?: number;
  estimatedMonthlyRevenue?: number;
  creatorName?: string;
  onSaved?: () => void;
}

const PRESET_PRICES = [49, 99, 149, 199, 299];

export function CreatorSubscriptionSettings({
  creatorId,
  initialEnabled = false,
  initialPrice = 99,
  initialPerks,
  totalSubscribers = 0,
  estimatedMonthlyRevenue: _estimatedMonthlyRevenue = 0,
  creatorName = "Öğretmen",
  onSaved,
}: CreatorSubscriptionSettingsProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [price, setPrice] = useState(initialPrice);
  const [perks, setPerks] = useState(initialPerks || DEFAULT_CREATOR_PERKS.join("\n"));
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");

  async function handleCopyLink() {
    if (!creatorId) return;
    try {
      const shareUrl = `${window.location.origin}/profile/${creatorId}?subscribe=1`;
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(25);
        } catch { /* ignore */ }
      }
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  }

  async function handleSave() {
    setIsSaving(true);
    setMessage(null);
    setStatus("idle");

    try {
      const response = await fetch("/api/creator/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_settings",
          enabled,
          price: Number(price),
          perks,
        }),
      });

      const json = await response.json().catch(() => null);

      if (!response.ok || !json?.data?.success) {
        throw new Error(json?.error || "Abonelik ayarları kaydedilemedi.");
      }

      setStatus("success");
      setMessage("Abonelik ayarlarınız başarıyla güncellendi.");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(30);
        } catch {
          // Ignored
        }
      }
      onSaved?.();
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-purple-100 bg-white p-5 shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-xl text-white shadow-sm">
            👑
          </div>
          <div>
            <h3 className="text-sm font-black text-night">İçerik Üretici Aboneliği</h3>
            <p className="text-xs font-semibold text-slate-500">
              Profilinde &quot;Abone Ol&quot; butonu aç ve abonelerine özel içerik üret
            </p>
          </div>
        </div>

        {/* Enable / Disable Toggle */}
        <label className="relative inline-flex cursor-pointer items-center">
          <input
            type="checkbox"
            className="sr-only peer"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600" />
        </label>
      </div>

      {/* Revenue & Stats Bar */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-purple-50/70 p-3 border border-purple-100/60">
          <span className="text-[0.65rem] font-bold text-purple-700 uppercase tracking-wider">
            Aktif Aboneler
          </span>
          <p className="mt-1 text-lg font-black text-purple-950">
            {totalSubscribers} <span className="text-xs font-bold text-purple-600">kişi</span>
          </p>
        </div>
        <div className="rounded-xl bg-fuchsia-50/70 p-3 border border-fuchsia-100/60">
          <span className="text-[0.65rem] font-bold text-fuchsia-700 uppercase tracking-wider">
            Aylık Tahmini Gelir
          </span>
          <p className="mt-1 text-lg font-black text-fuchsia-950">
            ₺{(totalSubscribers * price).toLocaleString("tr-TR")}{" "}
            <span className="text-xs font-bold text-fuchsia-600">/ ay</span>
          </p>
        </div>
      </div>

      {enabled ? (
        <div className="mt-5 space-y-4">
          {/* Price Selector */}
          <div>
            <label className="block text-xs font-black text-night mb-1.5">
              Aylık Abonelik Ücreti (₺)
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {PRESET_PRICES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPrice(preset)}
                  className={`tap-scale rounded-xl px-3 py-1.5 text-xs font-black transition ${
                    price === preset
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  ₺{preset}/ay
                </button>
              ))}
            </div>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-slate-400">
                ₺
              </span>
              <input
                type="number"
                min={0}
                max={10000}
                step={1}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-8 pr-4 py-2.5 text-sm font-black text-night outline-none focus:border-purple-500 focus:bg-white focus:ring-2 focus:ring-purple-100"
                placeholder="Özel fiyat girin"
              />
            </div>
          </div>

          {/* Perks Textarea */}
          <div>
            <label className="block text-xs font-black text-night mb-1.5">
              Abonelerine Sunacağın Ayrıcalıklar (Her satıra bir madde)
            </label>
            <textarea
              rows={4}
              value={perks}
              onChange={(e) => setPerks(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs font-medium text-night outline-none focus:border-purple-500 focus:bg-white focus:ring-2 focus:ring-purple-100 leading-relaxed"
              placeholder="Abonelerin göreceği ayrıcalıkları yazın..."
            />
          </div>

          {/* Live Preview Card */}
          <div className="rounded-xl border border-purple-200/80 bg-gradient-to-br from-purple-50/50 via-white to-fuchsia-50/40 p-4">
            <span className="text-[0.62rem] font-black uppercase tracking-wider text-purple-600">
              Profilinde Görünecek Önizleme
            </span>
            <div className="mt-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">👑</span>
                <div>
                  <p className="text-xs font-black text-night">@{creatorName.toLowerCase().replace(/\s+/g, "")} Abonesi Ol</p>
                  <p className="text-[0.68rem] font-bold text-purple-700">₺{price}/ay · Özel içerikler & rozet</p>
                </div>
              </div>
              <span className="rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-black text-white shadow-xs">
                Abone Ol
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-center text-xs font-medium text-slate-500">
          Abonelik kapalıyken profilinizde &quot;Abone Ol&quot; butonu görünmez ve sadece takipçileriniz paylaşımlarınıza erişir.
        </div>
      )}

      {/* Message Feedback */}
      {message && (
        <div
          className={`mt-4 rounded-xl p-3 text-center text-xs font-bold border ${
            status === "success"
              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
              : "bg-rose-50 text-rose-700 border-rose-200"
          }`}
        >
          {status === "success" ? "✅" : "⚠️"} {message}
        </div>
      )}

      {/* Subscriber List Action & Save Button */}
      <div className="mt-5 space-y-2">
        {enabled && creatorId ? (
          <button
            type="button"
            onClick={handleCopyLink}
            className={`tap-scale flex w-full h-10 items-center justify-center gap-2 rounded-xl border text-xs font-black transition ${
              copied
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-purple-200 bg-white text-purple-700 hover:bg-purple-50"
            }`}
          >
            <span>{copied ? "✅" : "🔗"}</span>
            <span>{copied ? "Abonelik Linki Kopyalandı!" : "Abonelik Davet Linkini Kopyala"}</span>
          </button>
        ) : null}

        {creatorId ? (
          <CreatorSubscribersListModal
            creatorId={creatorId}
            triggerButton={
              <button
                className="tap-scale flex w-full h-10 items-center justify-center gap-2 rounded-xl border border-purple-200 bg-purple-50 text-xs font-black text-purple-700 shadow-xs hover:bg-purple-100 transition"
                type="button"
              >
                <span>👥</span>
                <span>Aktif Abone Listesini Görüntüle ({totalSubscribers})</span>
              </button>
            }
          />
        ) : null}

        <button
          type="button"
          disabled={isSaving}
          onClick={handleSave}
          className="tap-scale flex w-full h-10 items-center justify-center gap-2 rounded-xl bg-purple-600 text-xs font-black text-white shadow-sm hover:bg-purple-700 transition disabled:opacity-50"
        >
          {isSaving ? "Kaydediliyor..." : "Abonelik Ayarlarını Kaydet"}
        </button>
      </div>
    </div>
  );
}
