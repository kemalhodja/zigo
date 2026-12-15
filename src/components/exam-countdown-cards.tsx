"use client";

import { Eye, EyeOff } from "lucide-react";
import { useEffect, useState } from "react";

export type ExamCountdownItem = {
  key: string;
  shortName: string;
  audience: string;
  year: number;
  daysRemaining: number;
  phase: {
    label: string;
    tip: string;
  };
};

const STORAGE_KEY = "zigo_exam_countdown_visibility_v1";

function buildDefaultVisibility(exams: ExamCountdownItem[]): Record<string, boolean> {
  const initial: Record<string, boolean> = {};
  for (const exam of exams) {
    initial[exam.key] = true;
  }
  return initial;
}

export function ExamCountdownCards({ exams }: { exams: ExamCountdownItem[] }) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>(() =>
    buildDefaultVisibility(exams),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const next = buildDefaultVisibility(exams);
        for (const exam of exams) {
          if (typeof parsed[exam.key] === "boolean") {
            next[exam.key] = parsed[exam.key] as boolean;
          }
        }
        setVisibility(next);
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHydrated(true);
    }
  }, [exams]);

  function persist(next: Record<string, boolean>) {
    setVisibility(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
  }

  function toggleExam(key: string) {
    persist({
      ...visibility,
      [key]: !(visibility[key] ?? true),
    });
  }

  function setAll(enabled: boolean) {
    const next: Record<string, boolean> = {};
    for (const exam of exams) {
      next[exam.key] = enabled;
    }
    persist(next);
  }

  const activeExams = exams.filter((exam) => visibility[exam.key] ?? true);
  const allEnabled = activeExams.length === exams.length;

  return (
    <section className="space-y-4" aria-label="YKS ve LGS Geri Sayım Sayaçları">
      {/* Countdown visibility controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-slate-500">
            Sayaçlar:
          </span>
          {exams.map((exam) => {
            const isEnabled = visibility[exam.key] ?? true;
            return (
              <button
                key={exam.key}
                type="button"
                role="switch"
                aria-checked={isEnabled}
                onClick={() => toggleExam(exam.key)}
                className={`tap-scale inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-black transition ${
                  isEnabled
                    ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200"
                }`}
              >
                <span
                  className={`size-2 rounded-full ${
                    isEnabled ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                <span>{exam.shortName}</span>
                <span className="text-[10px] font-bold opacity-80">
                  {isEnabled ? "Aktif" : "Kapalı"}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAll(!allEnabled)}
          className="tap-scale inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-500 transition hover:bg-slate-100 hover:text-night"
        >
          {allEnabled ? (
            <>
              <EyeOff className="h-3.5 w-3.5" />
              <span>Tümünü Kapat</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5" />
              <span>Tümünü Aç</span>
            </>
          )}
        </button>
      </div>

      {/* Active countdown cards */}
      {!hydrated ? (
        <div className="h-32 animate-pulse rounded-3xl border border-slate-100 bg-white/70" />
      ) : activeExams.length === 0 ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 text-center shadow-xs">
          <p className="text-sm font-black text-night">
            YKS ve LGS geri sayım sayaçları şu an kapalı
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Odaklanmak için sayaçları gizlediniz. İstediğiniz zaman yukarıdan veya buradan tekrar aktif edebilirsiniz.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {exams.map((exam) => (
              <button
                key={exam.key}
                type="button"
                onClick={() => toggleExam(exam.key)}
                className="tap-scale rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white shadow-xs transition hover:bg-indigo-700"
              >
                {exam.shortName} Sayacını Aç
              </button>
            ))}
          </div>
        </div>
      ) : (
        activeExams.map((exam) => {
          const urgent = exam.daysRemaining <= 30;
          return (
            <div
              key={`${exam.key}-${exam.year}`}
              className={`overflow-hidden rounded-3xl border shadow-sm ${
                urgent
                  ? "border-rose-200 bg-gradient-to-br from-rose-50 to-white"
                  : "border-indigo-100 bg-gradient-to-br from-indigo-50 to-white"
              }`}
            >
              <div className="flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-slate-400">
                    {exam.audience} · {exam.year}
                  </p>
                  <h2 className="text-lg font-black text-night">{exam.shortName}</h2>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p
                      className={`text-4xl font-black tabular-nums ${
                        urgent ? "text-rose-600" : "text-indigo-600"
                      }`}
                    >
                      {exam.daysRemaining}
                    </p>
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      gün kaldı
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleExam(exam.key)}
                    aria-label={`${exam.shortName} sayacını kapat`}
                    title={`${exam.shortName} sayacını kapat`}
                    className="tap-scale flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-400 transition hover:bg-white hover:text-slate-700"
                  >
                    <EyeOff className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="border-t border-white/60 bg-white/60 px-5 py-3">
                <span
                  className={`rounded-full px-2.5 py-1 text-[0.65rem] font-black uppercase tracking-wider ${
                    urgent
                      ? "bg-rose-100 text-rose-700"
                      : "bg-indigo-100 text-indigo-700"
                  }`}
                >
                  {exam.phase.label}
                </span>
                <p className="mt-2 text-sm font-semibold text-slate-600">
                  {exam.phase.tip}
                </p>
              </div>
            </div>
          );
        })
      )}
    </section>
  );
}
