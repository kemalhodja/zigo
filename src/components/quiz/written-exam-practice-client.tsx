"use client";

import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Pause,
  PenTool,
  Play,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import {
  calculateWrittenExamScore,
  WRITTEN_PRACTICE_EXAMS,
  type WrittenPracticeExam,
} from "@/lib/domain/written-exam-practice";

const STORAGE_KEY = "zigo:written_exam_practice:v1";
const HISTORY_STORAGE_KEY = "zigo:written_exam_history:v1";

type AttemptRecord = {
  id: string;
  examId: string;
  title: string;
  earnedPoints: number;
  totalPoints: number;
  savedAt: string;
};

type PersistedState = {
  selectedExamId: string;
  answersByQuestion: Record<string, string>;
  checkedRubrics: string[];
  revealedSolutions: string[];
};

function triggerHaptic(ms = 8) {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported haptic calls
    }
  }
}

function formatTimer(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function WrittenExamPracticeClient() {
  const [gradeFilter, setGradeFilter] = useState<string>("Tümü");
  const [selectedExamId, setSelectedExamId] = useState<string>(WRITTEN_PRACTICE_EXAMS[0].id);
  const [answersByQuestion, setAnswersByQuestion] = useState<Record<string, string>>({});
  const [checkedRubrics, setCheckedRubrics] = useState<Set<string>>(() => new Set());
  const [revealedSolutions, setRevealedSolutions] = useState<Set<string>>(() => new Set());
  const [attemptHistory, setAttemptHistory] = useState<AttemptRecord[]>([]);
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // 40-minute exam countdown timer
  const [secondsLeft, setSecondsLeft] = useState(40 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (parsed.selectedExamId && WRITTEN_PRACTICE_EXAMS.some((e) => e.id === parsed.selectedExamId)) {
          setSelectedExamId(parsed.selectedExamId);
        }
        if (parsed.answersByQuestion && typeof parsed.answersByQuestion === "object") {
          setAnswersByQuestion(parsed.answersByQuestion);
        }
        if (Array.isArray(parsed.checkedRubrics)) {
          setCheckedRubrics(new Set(parsed.checkedRubrics));
        }
        if (Array.isArray(parsed.revealedSolutions)) {
          setRevealedSolutions(new Set(parsed.revealedSolutions));
        }
      }
    } catch {
      // Ignore corrupt local storage
    }
    try {
      const rawHistory = window.localStorage.getItem(HISTORY_STORAGE_KEY);
      if (rawHistory) {
        const parsedHistory = JSON.parse(rawHistory) as AttemptRecord[];
        if (Array.isArray(parsedHistory)) {
          setAttemptHistory(parsedHistory.slice(0, 8));
        }
      }
    } catch {
      // Ignore corrupt history storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = {
        selectedExamId,
        answersByQuestion,
        checkedRubrics: [...checkedRubrics],
        revealedSolutions: [...revealedSolutions],
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [hydrated, selectedExamId, answersByQuestion, checkedRubrics, revealedSolutions]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const grades = useMemo(
    () => ["Tümü", ...Array.from(new Set(WRITTEN_PRACTICE_EXAMS.map((e) => e.grade)))],
    [],
  );

  const filteredExams = useMemo(
    () =>
      gradeFilter === "Tümü"
        ? WRITTEN_PRACTICE_EXAMS
        : WRITTEN_PRACTICE_EXAMS.filter((e) => e.grade === gradeFilter),
    [gradeFilter],
  );

  const activeExam: WrittenPracticeExam = useMemo(
    () =>
      WRITTEN_PRACTICE_EXAMS.find((e) => e.id === selectedExamId) ??
      filteredExams[0] ??
      WRITTEN_PRACTICE_EXAMS[0],
    [selectedExamId, filteredExams],
  );

  const score = useMemo(
    () => calculateWrittenExamScore(activeExam.questions, checkedRubrics),
    [activeExam, checkedRubrics],
  );

  const handleSelectExam = (exam: WrittenPracticeExam) => {
    triggerHaptic(6);
    setSelectedExamId(exam.id);
    setTimerRunning(false);
    setSecondsLeft(exam.durationMinutes * 60);
  };

  const toggleReveal = (qKey: string) => {
    triggerHaptic(8);
    setRevealedSolutions((prev) => {
      const next = new Set(prev);
      if (next.has(qKey)) next.delete(qKey);
      else next.add(qKey);
      return next;
    });
  };

  const toggleRubric = (rubricId: string) => {
    triggerHaptic(8);
    setCheckedRubrics((prev) => {
      const next = new Set(prev);
      if (next.has(rubricId)) next.delete(rubricId);
      else next.add(rubricId);
      return next;
    });
  };

  const handleSaveAttempt = () => {
    triggerHaptic(12);
    const nextRecord: AttemptRecord = {
      id: `att-${Date.now()}`,
      examId: activeExam.id,
      title: activeExam.title,
      earnedPoints: score.earnedPoints,
      totalPoints: score.totalPoints,
      savedAt: new Date().toISOString(),
    };
    const next = [nextRecord, ...attemptHistory].slice(0, 8);
    setAttemptHistory(next);
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2500);
  };

  const handleResetActiveExam = () => {
    triggerHaptic(10);
    const prefix = `${activeExam.id}:`;
    setAnswersByQuestion((prev) => {
      const next = { ...prev };
      for (const k of Object.keys(next)) {
        if (k.startsWith(prefix)) delete next[k];
      }
      return next;
    });
    const examRubricIds = new Set(activeExam.questions.flatMap((q) => q.rubric.map((r) => r.id)));
    setCheckedRubrics((prev) => new Set([...prev].filter((id) => !examRubricIds.has(id))));
    setRevealedSolutions((prev) => new Set([...prev].filter((k) => !k.startsWith(prefix))));
    setTimerRunning(false);
    setSecondsLeft(activeExam.durationMinutes * 60);
  };

  return (
    <div className="space-y-5">
      {/* Grade Filter & Exam Picker */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-night">MEB Açık Uçlu Yazılı Senaryoları</h2>
            <p className="text-xs font-medium text-slate-500">
              Adım adım yaz, puanlama baremiyle kendini değerlendir. İlerlemen otomatik kaydedilir.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {grades.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGradeFilter(g)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  gradeFilter === g
                    ? "bg-[#0047FF] text-white shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filteredExams.map((exam) => {
            const active = exam.id === activeExam.id;
            return (
              <button
                key={exam.id}
                type="button"
                onClick={() => handleSelectExam(exam)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-[#0047FF] bg-blue-50/70 ring-1 ring-[#0047FF]"
                    : "border-slate-200 bg-slate-50/60 hover:bg-slate-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-black text-indigo-700 border border-indigo-100">
                    {exam.grade} · {exam.subject}
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {exam.questions.length} Soru · {exam.durationMinutes} dk
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-1 text-xs font-black text-night">{exam.title}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Sticky Timer & Score Bar */}
      <div className="sticky top-[57px] z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-sm backdrop-blur-md print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-white">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono text-sm font-black">{formatTimer(secondsLeft)}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(6);
              setTimerRunning((v) => !v);
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{timerRunning ? "Duraklat" : "Süreyi Başlat"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setSecondsLeft(activeExam.durationMinutes * 60);
            }}
            title="Sayacı Sıfırla"
            className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-black text-emerald-800">
            Puanın: {score.earnedPoints} / {score.totalPoints}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Yazdır</span>
          </button>
          <button
            type="button"
            onClick={handleResetActiveExam}
            title="Bu sınavdaki cevapları temizle"
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Temizle</span>
          </button>
        </div>
      </div>

      {/* Exam Paper Header (for Print & Clarity) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="border-b border-slate-100 pb-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-black text-indigo-700">
            <Sparkles className="h-3 w-3" />
            {activeExam.term}
          </span>
          <h3 className="mt-1.5 text-base font-black text-night">{activeExam.title}</h3>
          <p className="text-xs font-medium text-slate-500">
            Toplam {activeExam.questions.length} açık uçlu soru · {activeExam.durationMinutes} dakika · 100 Tam Puan
          </p>
        </div>

        {/* Questions */}
        <div className="mt-4 space-y-5">
          {activeExam.questions.map((q) => {
            const qKey = `${activeExam.id}:q${q.number}`;
            const isRevealed = revealedSolutions.has(qKey);
            const qEarned = q.rubric.reduce(
              (sum, r) => (checkedRubrics.has(r.id) ? sum + r.points : sum),
              0,
            );

            return (
              <article
                key={qKey}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#0047FF]">
                    Soru {q.number} ({q.points} Puan)
                  </span>
                  <span className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-500 border border-slate-200">
                    {q.kazanim}
                  </span>
                </div>

                <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-900">
                  {q.text}
                </p>

                <div className="mt-3 print:hidden">
                  <textarea
                    rows={3}
                    value={answersByQuestion[qKey] ?? ""}
                    onChange={(e) =>
                      setAnswersByQuestion((prev) => ({ ...prev, [qKey]: e.target.value }))
                    }
                    placeholder="Çözüm adımlarını buraya yaz (otomatik kaydedilir)..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 outline-none focus:border-[#0047FF] focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => toggleReveal(qKey)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      isRevealed
                        ? "bg-slate-900 text-white"
                        : "border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    }`}
                  >
                    {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{isRevealed ? "Çözümü Gizle" : "Çözümü & Puan Baremini Gör"}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {qEarned > 0 && (
                      <span className="text-xs font-black text-emerald-700">
                        +{qEarned} / {q.points} puan
                      </span>
                    )}
                    <Link
                      href={`/board?askTitle=${encodeURIComponent(`${activeExam.grade} ${activeExam.subject} · Soru ${q.number}`)}&askDescription=${encodeURIComponent(q.text)}&askGrade=${encodeURIComponent(activeExam.grade)}&askTopic=${encodeURIComponent(q.kazanim.slice(0, 70))}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      <PenTool className="h-3 w-3 text-[#0047FF]" />
                      <span>Tahtada Çöz / Sor</span>
                    </Link>
                  </div>
                </div>

                {isRevealed && (
                  <div className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                    <div>
                      <p className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                        Örnek Tam Çözüm
                      </p>
                      <p className="mt-1 whitespace-pre-line text-xs font-semibold leading-relaxed text-emerald-950">
                        {q.solution}
                      </p>
                    </div>

                    <div className="border-t border-emerald-200/80 pt-2.5">
                      <p className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                        Kendini Puanla (MEB Puanlama Baremi)
                      </p>
                      <div className="mt-1.5 space-y-1.5">
                        {q.rubric.map((step) => {
                          const checked = checkedRubrics.has(step.id);
                          return (
                            <label
                              key={step.id}
                              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                checked
                                  ? "border-emerald-500 bg-white text-emerald-900"
                                  : "border-emerald-200/80 bg-white/60 text-slate-700 hover:bg-white"
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRubric(step.id)}
                                  className="h-4 w-4 accent-emerald-600"
                                />
                                {step.step}
                              </span>
                              <span className="shrink-0 font-black text-emerald-700">
                                +{step.points}p
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>

      {/* Summary Score Card */}
      <section className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-emerald-50 p-5 shadow-xs print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Yazılı Öz Değerlendirme Sonucun
              </p>
              <p className="text-lg font-black text-night">
                {score.earnedPoints} / {score.totalPoints} Puan · {score.gradeLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveAttempt}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-black text-white shadow-xs hover:bg-emerald-700 transition"
            >
              {savedFeedback ? "✓ Karnene Kaydedildi!" : "Sonucu Karneme Kaydet"}
            </button>
            <Link
              href="/quizzes"
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white hover:bg-slate-800 transition"
            >
              Quiz Arena&apos;ya Dön
            </Link>
          </div>
        </div>

        {attemptHistory.length > 0 && (
          <div className="mt-4 border-t border-indigo-100 pt-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Son Yazılı Denemelerim
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {attemptHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <span className="font-black text-night">{item.earnedPoints}/{item.totalPoints}</span>
                  {" · "}
                  <span className="truncate">{item.title.split("·")[0]?.trim()}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
