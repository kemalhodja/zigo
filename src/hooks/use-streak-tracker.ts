"use client";

import confetti from "canvas-confetti";
import { useEffect, useRef } from "react";

export function useStreakTracker(enabled = true) {
  const trackedRef = useRef(false);

  useEffect(() => {
    if (!enabled || trackedRef.current) return;
    trackedRef.current = true;

    async function trackStreak() {
      const todayKey = new Date().toISOString().slice(0, 10);
      try {
        if (window.localStorage.getItem("zigo_streak_checked_day") === todayKey) {
          return;
        }
        window.localStorage.setItem("zigo_streak_checked_day", todayKey);

        const res = await fetch("/api/streak/track", {
          method: "POST",
          credentials: "same-origin",
        });
        if (!res.ok) return;

        const result = (await res.json()) as {
          success: boolean;
          streakIncreased: boolean;
          streak: number;
          pointsAwarded: number;
        };

        if (result?.success) {
          if (result.streakIncreased) {
            confetti({
              particleCount: 100,
              spread: 70,
              origin: { y: 0.6 },
              colors: ["#fbbf24", "#f59e0b", "#d97706"],
              zIndex: 9999,
            });
          }

          window.dispatchEvent(
            new CustomEvent("zigo:streak-updated", {
              detail: result,
            }),
          );
        }
      } catch {
        // Ignore transient network errors
      }
    }

    const timer = setTimeout(() => {
      void trackStreak();
    }, 1500);

    return () => clearTimeout(timer);
  }, [enabled]);
}
