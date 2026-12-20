"use client";

import { Bell, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { useRealtime } from "@/hooks/use-realtime";

type NotificationAlert = {
  id: string;
  title: string;
  body: string;
};

export function formatNotificationAlert(payload: unknown): NotificationAlert {
  const row = (payload && typeof payload === "object" ? payload : {}) as {
    id?: unknown;
    kind?: unknown;
    type?: unknown;
    title?: unknown;
    message?: unknown;
    body?: unknown;
    actor_name?: unknown;
  };

  const rawTitle = typeof row.title === "string" ? row.title.trim() : "";
  const rawMessage =
    typeof row.message === "string"
      ? row.message.trim()
      : typeof row.body === "string"
        ? row.body.trim()
        : "";
  const actor = typeof row.actor_name === "string" ? row.actor_name.trim() : "";
  const rawType = typeof row.kind === "string" ? row.kind : typeof row.type === "string" ? row.type : "";
  const type = rawType.trim().toLowerCase();

  let fallbackTitle = "Yeni Bildirim";
  let fallbackBody = "Zigo hesabınızda yeni bir hareket var.";

  if (type === "like") {
    fallbackTitle = "Yeni Beğeni";
    fallbackBody = actor ? `${actor} paylaşımını beğendi.` : "Paylaşımın beğenildi.";
  } else if (type === "comment") {
    fallbackTitle = "Yeni Yorum";
    fallbackBody = actor ? `${actor} paylaşımına yorum yaptı.` : "Paylaşımına yeni bir yorum geldi.";
  } else if (type === "follow" || type === "follow_request") {
    fallbackTitle = "Yeni Takip";
    fallbackBody = actor ? `${actor} seni takip etmeye başladı.` : "Yeni bir takip bildirimim var.";
  } else if (type === "lesson_request") {
    fallbackTitle = "Özel Ders Talebi";
    fallbackBody = "Yeni bir özel ders talebi aldınız.";
  }

  return {
    id: typeof row.id === "string" && row.id ? row.id : `notif-${Date.now()}`,
    title: rawTitle || fallbackTitle,
    body: rawMessage || fallbackBody,
  };
}

function playNotificationChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1174.66, now + 0.1);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
    window.setTimeout(() => void ctx.close().catch(() => {}), 450);
  } catch {
    // Ignore audio context errors when autoplay policy blocks sound
  }
}

export function RealtimeNotificationsListener({ userId }: { userId?: string }) {
  const router = useRouter();
  const [alert, setAlert] = useState<NotificationAlert | null>(null);

  useRealtime("notifications", `user_id=eq.${userId || "none"}`, (payload) => {
    if (!userId || !payload) return;

    const formatted = formatNotificationAlert(payload);
    setAlert(formatted);

    window.dispatchEvent(new CustomEvent("zigo:new-realtime-notification", { detail: formatted }));
    playNotificationChime();

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([25, 40, 25]);
      } catch {
        // ignore
      }
    }

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted" &&
      document.hidden
    ) {
      try {
        new window.Notification(formatted.title, {
          body: formatted.body,
          icon: "/icon-192.png",
        });
      } catch {
        // ignore
      }
    }
  });

  useEffect(() => {
    if (!alert) return;
    const refreshTimeout = window.setTimeout(() => {
      router.refresh();
    }, 900);
    const hideTimeout = window.setTimeout(() => {
      setAlert(null);
    }, 6000);
    return () => {
      window.clearTimeout(refreshTimeout);
      window.clearTimeout(hideTimeout);
    };
  }, [alert, router]);

  if (!alert) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-3 top-3 z-50 w-[calc(100vw-1.5rem)] max-w-sm animate-in fade-in slide-in-from-top-3 duration-200 sm:right-5 sm:top-5"
    >
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
          <Bell className="size-5 animate-bounce" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black text-night">{alert.title}</p>
          <p className="mt-0.5 line-clamp-2 text-xs font-medium text-slate-600">{alert.body}</p>
          <Link
            href="/notifications"
            onClick={() => setAlert(null)}
            className="mt-2 inline-flex items-center rounded-lg bg-indigo-50 px-2.5 py-1 text-[11px] font-black text-indigo-700 hover:bg-indigo-100"
          >
            Bildirimleri Gör →
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setAlert(null)}
          aria-label="Bildirimi kapat"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
