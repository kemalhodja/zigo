"use client";

import Link from "next/link";
import React, { useEffect, useState } from "react";

import { SocialAvatar } from "@/components/social-primitives";
import type { CreatorSubscriberItem } from "@/lib/domain/creator-subscription";

export interface CreatorSubscribersListModalProps {
  creatorId: string;
  triggerButton?: React.ReactNode;
}

export function CreatorSubscribersListModal({
  creatorId,
  triggerButton,
}: CreatorSubscribersListModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribers, setSubscribers] = useState<CreatorSubscriberItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  async function loadSubscribers() {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/creator/subscription?creatorId=${creatorId}&view=subscribers`);
      const json = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(json?.error || "Abone listesi yüklenemedi.");
      }

      setSubscribers(json?.data?.subscribers ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleOpen() {
    setIsOpen(true);
    void loadSubscribers();
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(15);
      } catch {
        // Ignored
      }
    }
  }

  function handleClose() {
    setIsOpen(false);
    setSearchQuery("");
  }

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && isOpen) {
        handleClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const filteredSubscribers = subscribers.filter((sub) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      sub.subscriberName.toLowerCase().includes(query) ||
      sub.subscriberRole.toLowerCase().includes(query)
    );
  });

  return (
    <>
      {triggerButton ? (
        <span onClick={handleOpen} role="presentation">
          {triggerButton}
        </span>
      ) : (
        <button
          className="tap-scale inline-flex items-center gap-1.5 rounded-xl border border-purple-300/40 bg-purple-900/30 px-3.5 py-2 text-xs font-black text-purple-200 transition hover:bg-purple-900/50"
          onClick={handleOpen}
          type="button"
        >
          <span>👥</span>
          <span>Abone Listesini Gör</span>
        </button>
      )}

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
            onClick={handleClose}
            role="presentation"
          />

          {/* Dialog Container */}
          <div
            aria-labelledby="subscribers-modal-title"
            aria-modal="true"
            className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-200"
            role="dialog"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <span className="flex size-9 items-center justify-center rounded-xl bg-purple-600/40 text-lg ring-1 ring-purple-400/30">
                  👑
                </span>
                <div>
                  <h3 className="text-base font-black tracking-tight" id="subscribers-modal-title">
                    Abone Listesi
                  </h3>
                  <p className="text-[0.68rem] font-semibold text-purple-200/80">
                    Özel içeriklerinize abone olan tüm öğrenciler ve veliler
                  </p>
                </div>
              </div>
              <button
                aria-label="Kapat"
                className="tap-scale flex size-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20 hover:text-white"
                onClick={handleClose}
                type="button"
              >
                ✕
              </button>
            </div>

            {/* Search Bar & Count */}
            <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                    🔍
                  </span>
                  <input
                    className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Abonelerde ara..."
                    type="text"
                    value={searchQuery}
                  />
                </div>
                <span className="shrink-0 rounded-lg bg-purple-100 px-2.5 py-1.5 text-[0.68rem] font-black text-purple-800">
                  {subscribers.length} Abone
                </span>
              </div>
            </div>

            {/* Content List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {isLoading ? (
                <div className="space-y-3 py-6">
                  {[1, 2, 3].map((i) => (
                    <div className="flex animate-pulse items-center gap-3 rounded-2xl bg-slate-100 p-3" key={i}>
                      <div className="size-10 rounded-full bg-slate-200" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-1/3 rounded-sm bg-slate-200" />
                        <div className="h-2 w-1/4 rounded-sm bg-slate-200" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="py-8 text-center">
                  <p className="text-xs font-semibold text-rose-600">{error}</p>
                  <button
                    className="mt-3 rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                    onClick={() => void loadSubscribers()}
                    type="button"
                  >
                    Tekrar Dene
                  </button>
                </div>
              ) : filteredSubscribers.length === 0 ? (
                <div className="py-12 text-center">
                  <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-purple-50 text-2xl">
                    👑
                  </span>
                  <h4 className="mt-3 text-sm font-black text-slate-800">
                    {searchQuery ? "Eşleşen abone bulunamadı" : "Henüz aktif aboneniz yok"}
                  </h4>
                  <p className="mx-auto mt-1 max-w-xs text-xs font-medium text-slate-500">
                    {searchQuery
                      ? "Farklı bir arama terimi deneyebilirsiniz."
                      : "Abonelere özel soru çözümleri ve VIP ders notları paylaşarak öğrenci ve velileri abone olmaya teşvik edin."}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredSubscribers.map((subscriber) => {
                    const roleLabel =
                      subscriber.subscriberRole === "student"
                        ? "Öğrenci"
                        : subscriber.subscriberRole === "parent"
                          ? "Veli"
                          : subscriber.subscriberRole === "teacher"
                            ? "Öğretmen"
                            : subscriber.subscriberRole;

                    const formattedDate = new Date(subscriber.createdAt).toLocaleDateString("tr-TR", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    });

                    return (
                      <div
                        className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white p-3 shadow-xs transition hover:border-purple-200 hover:shadow-sm"
                        key={subscriber.subscriptionId}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <SocialAvatar
                            className="size-10 text-sm ring-1 ring-purple-200 shrink-0"
                            imageUrl={subscriber.subscriberAvatar}
                            label={subscriber.subscriberName}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="truncate text-xs font-black text-slate-900">
                                {subscriber.subscriberName}
                              </p>
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.62rem] font-bold text-slate-600">
                                {roleLabel}
                              </span>
                            </div>
                            <p className="text-[0.65rem] font-semibold text-slate-400 mt-0.5">
                              {formattedDate} tarihinden beri abone
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[0.68rem] font-black text-emerald-700 ring-1 ring-emerald-200">
                            ₺{subscriber.pricePaid}/ay
                          </span>
                          <Link
                            className="tap-scale rounded-lg bg-slate-100 px-2.5 py-1 text-[0.68rem] font-black text-slate-700 hover:bg-slate-200"
                            href={`/profile/${subscriber.subscriberId}`}
                            onClick={handleClose}
                          >
                            Profil
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 text-right">
              <button
                className="tap-scale rounded-xl bg-slate-200 px-4 py-2 text-xs font-black text-slate-800 hover:bg-slate-300"
                onClick={handleClose}
                type="button"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
