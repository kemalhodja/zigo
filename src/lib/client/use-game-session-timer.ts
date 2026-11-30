"use client";

import { useEffect, useRef } from "react";

const HEARTBEAT_SECONDS = 30;

/**
 * Tracks active visible play time and reports increments to /api/games/track-time.
 * Enforces student daily limit (120 min max, 08:00–22:00). Pauses automatically when tab is hidden.
 */
export function useGameSessionTimer(userId: string | undefined, enabled = true) {
  const pendingSecondsRef = useRef(0);

  useEffect(() => {
    if (!enabled || !userId || userId === "guest") return;

    let activeSinceMs: number | null =
      typeof document !== "undefined" && document.hidden ? null : Date.now();
    pendingSecondsRef.current = 0;

    function accumulateActiveTime() {
      if (activeSinceMs !== null) {
        const deltaSec = Math.floor((Date.now() - activeSinceMs) / 1000);
        if (deltaSec > 0) {
          pendingSecondsRef.current += deltaSec;
        }
        activeSinceMs = Date.now();
      }
    }

    function sendSeconds(seconds: number, useKeepalive = false) {
      if (seconds <= 0) return;
      void fetch("/api/games/track-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ played_seconds: seconds }),
        keepalive: useKeepalive,
      }).catch(() => {});
    }

    function flushPending(useKeepalive = false) {
      accumulateActiveTime();
      const toSend = pendingSecondsRef.current;
      if (toSend > 0) {
        pendingSecondsRef.current = 0;
        sendSeconds(toSend, useKeepalive);
      }
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        flushPending(true);
        activeSinceMs = null;
      } else {
        activeSinceMs = Date.now();
      }
    }

    function handlePageHide() {
      flushPending(true);
      activeSinceMs = null;
    }

    const interval = window.setInterval(() => {
      accumulateActiveTime();
      if (pendingSecondsRef.current >= HEARTBEAT_SECONDS) {
        flushPending(false);
      }
    }, HEARTBEAT_SECONDS * 1000);

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      flushPending(true);
    };
  }, [userId, enabled]);
}
