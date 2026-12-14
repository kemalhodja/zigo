"use client";

import Link from "next/link";
import React, { useState } from "react";

import { SocialAvatar } from "@/components/social-primitives";
import type { UserSubscribedCreatorItem } from "@/lib/domain/creator-subscription";

export interface UserCreatorSubscriptionsProps {
  initialSubscriptions: UserSubscribedCreatorItem[];
}

export function UserCreatorSubscriptions({
  initialSubscriptions,
}: UserCreatorSubscriptionsProps) {
  const [subscriptions, setSubscriptions] = useState(initialSubscriptions);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleCancelSubscription(creatorId: string, creatorName: string) {
    if (!window.confirm(`@${creatorName} üreticisine olan aboneliğinizi sonlandırmak istediğinize emin misiniz?`)) {
      return;
    }

    setCancellingId(creatorId);
    setFeedback(null);

    try {
      const response = await fetch("/api/creator/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          creatorId,
        }),
      });

      const json = await response.json().catch(() => null);

      if (!response.ok || !json?.data?.success) {
        throw new Error(json?.error || "Abonelik iptal edilemedi.");
      }

      setSubscriptions((prev) => prev.filter((s) => s.creatorId !== creatorId));
      setFeedback(`@${creatorName} aboneliğiniz sonlandırıldı.`);

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(20);
        } catch {
          // Ignored
        }
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setCancellingId(null);
    }
  }

  if (subscriptions.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-100 bg-white p-5 text-center shadow-xs">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-purple-50 text-2xl">
          👑
        </div>
        <h4 className="mt-3 text-sm font-black text-night">İçerik Üretici Abonelikleri</h4>
        <p className="mx-auto mt-1 max-w-xs text-xs font-semibold leading-relaxed text-slate-500">
          Henüz abone olduğunuz bir öğretmen veya eğitim kurumu bulunmuyor.
        </p>
        <Link
          href="/explore"
          className="tap-scale mt-3.5 inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-black text-white shadow-xs hover:bg-purple-700 transition"
        >
          <span>Öğretmenleri Keşfet</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-purple-100 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="text-lg">👑</span>
          <div>
            <h3 className="text-sm font-black text-night">Abone Olduğun Üreticiler</h3>
            <p className="text-[0.68rem] font-bold text-slate-400">
              {subscriptions.length} aktif içerik üretici aboneliği
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="mt-3 rounded-xl bg-purple-50 p-2.5 text-center text-xs font-bold text-purple-900 border border-purple-100">
          ℹ️ {feedback}
        </div>
      )}

      <div className="mt-3 divide-y divide-slate-100">
        {subscriptions.map((sub) => (
          <div key={sub.subscriptionId} className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <SocialAvatar
                  accent="from-purple-600 to-indigo-600"
                  className="size-10 text-sm ring-2 ring-purple-100"
                  imageUrl={sub.creatorAvatar}
                  label={sub.creatorName}
                />
                <span className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-purple-600 text-[0.55rem] text-white">
                  👑
                </span>
              </div>
              <div className="min-w-0">
                <Link
                  href={`/profile/${sub.creatorId}?tab=subscribers`}
                  className="truncate text-xs font-black text-night hover:text-purple-600 block transition"
                >
                  {sub.creatorName}
                </Link>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[0.65rem] font-black text-purple-700">
                    ₺{sub.pricePaid}/ay
                  </span>
                  {sub.expiresAt && (
                    <span className="text-[0.62rem] font-medium text-slate-400">
                      Yenileme: {new Date(sub.expiresAt).toLocaleDateString("tr-TR")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-3">
              <Link
                href={`/profile/${sub.creatorId}?tab=subscribers`}
                className="tap-scale rounded-lg bg-purple-50 px-2.5 py-1.5 text-[0.68rem] font-black text-purple-800 hover:bg-purple-100 transition"
              >
                Özel İçerikler
              </Link>
              <button
                type="button"
                disabled={cancellingId === sub.creatorId}
                onClick={() => handleCancelSubscription(sub.creatorId, sub.creatorName)}
                className="tap-scale rounded-lg border border-slate-200 px-2 py-1.5 text-[0.65rem] font-bold text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition disabled:opacity-50"
              >
                {cancellingId === sub.creatorId ? "..." : "İptal"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
