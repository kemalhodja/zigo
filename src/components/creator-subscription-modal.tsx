"use client";

import React, { useState } from "react";

import { SocialAvatar, VerifiedBadge } from "@/components/social-primitives";

export interface CreatorSubscriptionModalProps {
  creatorId: string;
  creatorName: string;
  creatorAvatar?: string | null;
  creatorRole?: string | null;
  creatorOrganizationType?: string | null;
  isVerified?: boolean;
  initialPrice?: number;
  initialIsSubscribed?: boolean;
  initialPerks?: string | null;
  triggerButton?: React.ReactNode;
  defaultOpen?: boolean;
  onSubscriptionChange?: (isSubscribed: boolean) => void;
}

export function CreatorSubscriptionModal({
  creatorId,
  creatorName,
  creatorAvatar,
  creatorRole = "Öğretmen",
  creatorOrganizationType,
  isVerified = false,
  initialPrice = 99,
  initialIsSubscribed = false,
  initialPerks,
  triggerButton,
  defaultOpen = false,
  onSubscriptionChange,
}: CreatorSubscriptionModalProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [isSubscribed, setIsSubscribed] = useState(initialIsSubscribed);
  const price = initialPrice;
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const perksList = initialPerks
    ? initialPerks.split("\n").filter(Boolean)
    : [
        "👑 Özel Abone Rozeti (Yorumlarda adınızın yanında mor taç rozeti)",
        "📚 Abonelere Özel İçerikler (Özel soru çözümleri, ders notları ve tüyolar)",
        "🎯 Öncelikli Soru Cevaplama (Öğretmene/kuruma doğrudan soru sorma)",
        "💬 Abonelere Özel Yorum Alanı (Yalnızca abonelerin katılabildiği soru-cevap)",
      ];

  function openModal() {
    setIsOpen(true);
    setError(null);
    setSuccessMessage(null);
  }

  function closeModal() {
    setIsOpen(false);
    setError(null);
    setSuccessMessage(null);
  }

  async function handleToggleSubscription() {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);

    // Haptic feedback
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(25);
      } catch {
        // Ignored
      }
    }

    try {
      const action = isSubscribed ? "cancel" : "subscribe";
      const response = await fetch("/api/creator/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          creatorId,
        }),
      });

      const json = (await response.json().catch(() => null)) as {
        error?: string;
        data?: {
          success?: boolean;
          requiresCheckout?: boolean;
          checkoutUrl?: string | null;
        };
      } | null;

      if (!response.ok || !json?.data?.success) {
        throw new Error(json?.error || "İşlem gerçekleştirilemedi. Lütfen tekrar deneyin.");
      }

      if (json.data.requiresCheckout && json.data.checkoutUrl) {
        setSuccessMessage("Güvenli ödeme sayfasına yönlendiriliyorsunuz...");
        window.location.href = json.data.checkoutUrl;
        return;
      }

      const nextSubState = !isSubscribed;
      setIsSubscribed(nextSubState);
      onSubscriptionChange?.(nextSubState);

      if (nextSubState) {
        setSuccessMessage(`Tebrikler! @${creatorName.toLowerCase().replace(/\s+/g, "")} abonesi oldunuz.`);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate([30, 50, 30]);
          } catch {
            // Ignored
          }
        }
      } else {
        setSuccessMessage("Aboneliğiniz iptal edildi.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <>
      {triggerButton ? (
        <div onClick={openModal} className="cursor-pointer inline-flex">
          {triggerButton}
        </div>
      ) : (
        <button
          type="button"
          onClick={openModal}
          className={`tap-scale inline-flex h-9.5 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-black shadow-xs transition ${
            isSubscribed
              ? "border border-purple-200 bg-purple-50 text-purple-900 hover:bg-purple-100"
              : "bg-gradient-to-r from-purple-600 via-indigo-600 to-fuchsia-600 text-white shadow-purple-600/20 hover:brightness-105 active:scale-[0.98]"
          }`}
        >
          <span>👑</span>
          <span>{isSubscribed ? "Abonesin" : `Abone Ol · ₺${price}/ay`}</span>
        </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div
            className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-100 animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="creator-sub-modal-title"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={closeModal}
              className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 transition"
              aria-label="Kapat"
            >
              <svg className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>

            {/* Header Banner */}
            <div className="flex flex-col items-center text-center">
              <div className="relative mb-3">
                <div className="absolute -inset-1 rounded-full bg-gradient-to-r from-purple-600 via-pink-500 to-amber-400 blur-sm opacity-70 animate-pulse" />
                <SocialAvatar
                  accent="from-purple-600 to-pink-500"
                  className="relative size-18 text-2xl ring-4 ring-white shadow-md"
                  imageUrl={creatorAvatar}
                  label={creatorName}
                />
                <span className="absolute -bottom-1 -right-1 flex size-7 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-indigo-600 text-sm shadow-md ring-2 ring-white">
                  👑
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <h3 id="creator-sub-modal-title" className="text-base font-black text-night">
                  {creatorName}
                </h3>
                {isVerified && <VerifiedBadge className="size-4" />}
              </div>

              <span className="mt-0.5 rounded-full bg-purple-50 px-2.5 py-0.5 text-[0.65rem] font-black uppercase tracking-wider text-purple-700">
                {creatorOrganizationType || creatorRole}
              </span>

              {/* Price Tag */}
              <div className="mt-4 rounded-2xl bg-gradient-to-r from-purple-50 via-fuchsia-50 to-pink-50 p-3.5 border border-purple-100/80 w-full">
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-2xl font-black text-purple-950">₺{price}</span>
                  <span className="text-xs font-bold text-purple-700">/ ay</span>
                </div>
                <p className="mt-0.5 text-[0.68rem] font-semibold text-purple-600/90">
                  İstediğin zaman tek tıkla iptal edebilirsin.
                </p>
              </div>
            </div>

            {/* Perks Section */}
            <div className="mt-5 space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-400">
                Abonelik Ayrıcalıkları
              </h4>
              <ul className="space-y-2 text-xs font-bold text-slate-700">
                {perksList.map((perk, index) => (
                  <li key={index} className="flex items-start gap-2 rounded-xl bg-slate-50/80 p-2.5 border border-slate-100">
                    <span className="shrink-0 text-base leading-none">✨</span>
                    <span className="leading-snug">{perk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Error or Success Feedback */}
            {error && (
              <div className="mt-3 rounded-xl bg-rose-50 p-2.5 text-center text-xs font-bold text-rose-700 border border-rose-200">
                ⚠️ {error}
              </div>
            )}
            {successMessage && (
              <div className="mt-3 rounded-xl bg-emerald-50 p-2.5 text-center text-xs font-bold text-emerald-800 border border-emerald-200">
                🎉 {successMessage}
              </div>
            )}

            {/* CTA Button */}
            <div className="mt-5">
              <button
                type="button"
                disabled={isLoading}
                onClick={handleToggleSubscription}
                className={`tap-scale flex w-full h-11 items-center justify-center gap-2 rounded-2xl text-xs font-black shadow-md transition disabled:opacity-50 ${
                  isSubscribed
                    ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                    : "bg-gradient-to-r from-purple-600 via-indigo-600 to-fuchsia-600 text-white shadow-purple-600/30 hover:brightness-105 active:scale-[0.99]"
                }`}
              >
                {isLoading ? (
                  <span>İşleniyor...</span>
                ) : isSubscribed ? (
                  <span>Aboneliği Sonlandır</span>
                ) : (
                  <>
                    <span>👑</span>
                    <span>Abone Ol · ₺{price}/ay</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
