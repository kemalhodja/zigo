"use client";

import { Award, ExternalLink, Minimize2, Pause, Play, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface PipPomodoroWidgetProps {
  initialSeconds?: number;
  topic?: string;
  onSessionComplete?: () => void;
}

const STORAGE_KEY = "zigo_pomodoro_state_v1";

export function PipPomodoroWidget({
  initialSeconds = 1500, // 25 min default
  topic = "MEB Odaklanma Seansı",
  onSessionComplete,
}: PipPomodoroWidgetProps) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [currentTopic, setCurrentTopic] = useState(topic);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetTimeRef = useRef<number | null>(null);

  // Restore state from localStorage on mount (Rule 5: State Persistence)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.topic) setCurrentTopic(saved.topic);
        if (typeof saved.isMinimized === "boolean") setIsMinimized(saved.isMinimized);
        if (typeof saved.isVisible === "boolean") setIsVisible(saved.isVisible);

        if (saved.isRunning && saved.targetTimestamp) {
          const remaining = Math.max(0, Math.round((saved.targetTimestamp - Date.now()) / 1000));
          if (remaining > 0) {
            setSecondsLeft(remaining);
            setIsRunning(true);
            targetTimeRef.current = saved.targetTimestamp;
          } else {
            setSecondsLeft(0);
            setIsRunning(false);
          }
        } else if (typeof saved.secondsLeft === "number") {
          setSecondsLeft(saved.secondsLeft);
        }
      }
    } catch {
      // Safe fallback
    }
  }, []);

  // Sync state to localStorage whenever changed
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          secondsLeft,
          isRunning,
          targetTimestamp: targetTimeRef.current,
          topic: currentTopic,
          isMinimized,
          isVisible,
        })
      );
    } catch {
      // Safe fallback
    }
  }, [secondsLeft, isRunning, currentTopic, isMinimized, isVisible]);

  const secondsLeftRef = useRef(secondsLeft);
  secondsLeftRef.current = secondsLeft;

  // Global event listener to toggle widget from TopBar or other components
  useEffect(() => {
    function handleToggle(e: Event) {
      const customEvent = e as CustomEvent<{ topic?: string }>;
      if (customEvent.detail?.topic) {
        setCurrentTopic(customEvent.detail.topic);
      }
      setIsVisible((prev) => !prev);
    }

    window.addEventListener("toggle-pip-pomodoro", handleToggle);
    return () => window.removeEventListener("toggle-pip-pomodoro", handleToggle);
  }, []);

  // Timer countdown based on real clock targetTimestamp to survive tab throttling
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isRunning) {
      if (!targetTimeRef.current) {
        targetTimeRef.current = Date.now() + secondsLeftRef.current * 1000;
      }

      interval = setInterval(() => {
        if (!targetTimeRef.current) return;
        const diff = Math.max(0, Math.round((targetTimeRef.current - Date.now()) / 1000));
        setSecondsLeft(diff);

        if (diff <= 0) {
          setIsRunning(false);
          targetTimeRef.current = null;
          if (onSessionComplete) onSessionComplete();
        }
      }, 1000);
    } else {
      targetTimeRef.current = null;
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, onSessionComplete]);

  // Format time mm:ss
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const timeFormatted = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  // Native Picture-in-Picture via Canvas Stream
  async function triggerNativePip() {
    try {
      const canvas = canvasRef.current || document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 250;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(0, 0, 400, 250);
        ctx.fillStyle = "#a855f7";
        ctx.font = "bold 20px sans-serif";
        ctx.fillText("ZIGO ODAK SAYACI", 30, 50);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 64px sans-serif";
        ctx.fillText(timeFormatted, 30, 130);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "16px sans-serif";
        ctx.fillText(currentTopic, 30, 180);
      }

      if (!videoRef.current) {
        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        const canvasWithStream = canvas as HTMLCanvasElement & { captureStream?: (fps: number) => MediaStream };
        const stream = typeof canvasWithStream.captureStream === "function" ? canvasWithStream.captureStream(10) : null;
        if (stream) {
          video.srcObject = stream;
          await video.play();
          videoRef.current = video;
          await video.requestPictureInPicture();
        }
      } else {
        await videoRef.current.requestPictureInPicture();
      }
    } catch {
      // Fallback: floating in-page widget is already active!
    }
  }

  function handleStartPause() {
    if (!isRunning) {
      targetTimeRef.current = Date.now() + secondsLeft * 1000;
      setIsRunning(true);
    } else {
      setIsRunning(false);
      targetTimeRef.current = null;
    }
  }

  function handleReset() {
    setIsRunning(false);
    targetTimeRef.current = null;
    setSecondsLeft(initialSeconds);
  }

  if (!isVisible) {
    return null;
  }

  return (
    <div className="fixed bottom-20 right-4 z-40 animate-in slide-in-from-bottom-5 duration-200 lg:bottom-6 lg:right-6">
      <div className="w-80 rounded-3xl border border-slate-700/80 bg-slate-900/95 p-5 text-white shadow-2xl backdrop-blur-md">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex size-6 items-center justify-center rounded-lg bg-violet-600 text-xs">
              ⏱️
            </span>
            <span className="text-xs font-black text-slate-200 truncate max-w-[130px]">{currentTopic}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={triggerNativePip}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Ayrı Küçük Pencerede Aç (PiP)"
            >
              <ExternalLink className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized((m) => !m)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Küçült"
            >
              <Minimize2 className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsVisible(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Kapat"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>

        {/* Minimized view */}
        {isMinimized ? (
          <div className="flex items-center justify-between pt-3">
            <span className="text-xl font-black font-mono text-violet-400">{timeFormatted}</span>
            <button
              type="button"
              onClick={handleStartPause}
              className="rounded-xl bg-violet-600 px-3 py-1 text-xs font-black"
            >
              {isRunning ? "Durdur" : "Başlat"}
            </button>
          </div>
        ) : (
          /* Full widget view */
          <div className="mt-4 space-y-3">
            <div className="text-center">
              <span className="text-4xl font-black font-mono tracking-wider text-white">
                {timeFormatted}
              </span>
              <p className="mt-1 text-[0.65rem] font-bold text-slate-400">
                YouTube veya diğer sekmelerdeyken de sayacınız işler
              </p>
            </div>

            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleStartPause}
                className={`tap-scale flex items-center gap-2 rounded-2xl px-6 py-2.5 text-xs font-black shadow-md ${
                  isRunning
                    ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                    : "bg-violet-600 text-white hover:bg-violet-500"
                }`}
              >
                {isRunning ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
                <span>{isRunning ? "Duraklat" : "Odaklan"}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="rounded-2xl border border-slate-700 bg-slate-800 p-2.5 text-slate-300 hover:bg-slate-700 hover:text-white"
                title="Sıfırla"
              >
                <RotateCcw className="size-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-800/80 px-3 py-2 text-[0.65rem] font-bold text-slate-300">
              <div className="flex items-center gap-1.5 text-amber-400">
                <Award className="size-3" />
                <span>Seans Sonu Ödülü</span>
              </div>
              <span className="font-black text-emerald-400">+25 Lig Puanı</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
