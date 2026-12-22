"use client";

import {
  Camera,
  CheckCircle2,
  Film,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  Mic,
  PenTool,
  RefreshCw,
  Send,
  Square,
  Trash2,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SmartBoardBridgeActions } from "./smart-board-client";

export type BoardAreaOption = {
  id: number;
  area_name: string;
};

export type BoardViewerInfo = {
  id: string;
  role: string;
  isVerified: boolean;
  fullName: string | null;
  interestAreaIds: number[];
};

type SnapQuestionRow = {
  id: string;
  author_id: string;
  author_name: string | null;
  author_avatar: string | null;
  area_id: number;
  title: string;
  description: string;
  image_url: string | null;
  is_resolved: boolean;
  created_at: string;
  answer_count?: number;
};

type QuestionAnswerRow = {
  id: string;
  teacher_id: string;
  teacher_name?: string | null;
  teacher_verified?: boolean;
  teacher?: { full_name: string | null; is_verified: boolean } | null;
  content: string;
  video_url: string | null;
  audio_url: string | null;
  media_duration_sec: number | null;
  created_at: string;
};

type QuestionDetailPayload = {
  question: SnapQuestionRow | null;
  answers: QuestionAnswerRow[];
};

type StudioTab = "feed" | "ask" | "solve";
type RecordMode = "video" | "audio";

const MAX_VIDEO_RECORD_SECONDS = 30;
const MAX_AUDIO_RECORD_SECONDS = 60;

function formatTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SmartBoardQaStudio({
  areas,
  viewer,
  getBoardActions,
}: {
  areas: BoardAreaOption[];
  viewer: BoardViewerInfo | null;
  getBoardActions: () => SmartBoardBridgeActions | null;
}) {
  const isTeacher = viewer?.role === "teacher";
  const isVerifiedTeacher = Boolean(viewer && viewer.role === "teacher" && viewer.isVerified);
  const canAsk = Boolean(viewer && viewer.role !== "teacher");

  const [tab, setTab] = useState<StudioTab>("feed");
  const [filterMode, setFilterMode] = useState<"all" | "open" | "mine">("all");
  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>("");

  const [questions, setQuestions] = useState<SnapQuestionRow[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [activeDetail, setActiveDetail] = useState<QuestionDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Ask Question State
  const defaultAskAreaId = useMemo(() => {
    if (viewer && viewer.interestAreaIds.length > 0) {
      return String(viewer.interestAreaIds[0]);
    }
    return areas[0] ? String(areas[0].id) : "";
  }, [areas, viewer]);

  const [askAreaId, setAskAreaId] = useState(defaultAskAreaId);
  const [askTitle, setAskTitle] = useState("");
  const [askDescription, setAskDescription] = useState("");
  const [askFile, setAskFile] = useState<File | null>(null);
  const [askPreviewUrl, setAskPreviewUrl] = useState<string | null>(null);
  const [submittingAsk, setSubmittingAsk] = useState(false);

  // Teacher Video / Audio Recording State
  const [recordMode, setRecordMode] = useState<RecordMode>("video");
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState<number>(0);
  const [answerContent, setAnswerContent] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const activeStreamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecondsRef = useRef<number>(0);

  const areaNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const area of areas) {
      map.set(area.id, area.area_name);
    }
    return map;
  }, [areas]);

  const cleanupRecordingStreams = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    for (const stream of activeStreamsRef.current) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    activeStreamsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      cleanupRecordingStreams();
      if (askPreviewUrl) URL.revokeObjectURL(askPreviewUrl);
      if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    };
  }, [askPreviewUrl, cleanupRecordingStreams, recordedUrl]);

  const loadQuestions = useCallback(async () => {
    if (!viewer) return;
    setLoadingQuestions(true);
    try {
      const endpoint =
        filterMode === "mine"
          ? "/api/questions?mine=1"
          : `/api/questions?snap=1${selectedAreaFilter ? `&areaId=${encodeURIComponent(selectedAreaFilter)}` : ""}`;
      const res = await fetch(endpoint, { cache: "no-store" });
      const payload = (await res.json().catch(() => ({}))) as { data?: SnapQuestionRow[] };
      if (res.ok && Array.isArray(payload.data)) {
        const rows =
          filterMode === "open"
            ? payload.data.filter((q) => !q.is_resolved)
            : payload.data;
        setQuestions(rows);
      }
    } finally {
      setLoadingQuestions(false);
    }
  }, [filterMode, selectedAreaFilter, viewer]);

  useEffect(() => {
    void loadQuestions();
  }, [loadQuestions]);

  const openQuestionDetail = useCallback(async (questionId: string) => {
    setLoadingDetail(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/questions?questionId=${encodeURIComponent(questionId)}`, {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => ({}))) as { data?: QuestionDetailPayload };
      if (res.ok && payload.data?.question) {
        setActiveDetail(payload.data);
      }
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  const handleCaptureBoardAsQuestion = async () => {
    const actions = getBoardActions();
    if (!actions) return;
    const blob = await actions.capturePngBlob();
    if (!blob) {
      setFeedback({ type: "err", text: "Tahta görüntüsü alınamadı." });
      return;
    }
    const file = new File([blob], `tahta-soru-${Date.now()}.png`, { type: "image/png" });
    if (askPreviewUrl) URL.revokeObjectURL(askPreviewUrl);
    setAskFile(file);
    setAskPreviewUrl(URL.createObjectURL(file));
    setFeedback({ type: "ok", text: "Tahtadaki çiziminiz soru görseli olarak eklendi." });
  };

  const handleAskFileChange = (file: File | null) => {
    if (!file) return;
    if (askPreviewUrl) URL.revokeObjectURL(askPreviewUrl);
    setAskFile(file);
    setAskPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewer) return;
    setFeedback(null);

    if (!askAreaId) {
      setFeedback({ type: "err", text: "Lütfen bir ders / branş seçin." });
      return;
    }
    if (askTitle.trim().length < 3 || askDescription.trim().length < 5) {
      setFeedback({ type: "err", text: "Başlık en az 3, açıklama en az 5 karakter olmalıdır." });
      return;
    }

    setSubmittingAsk(true);
    try {
      let imageUrl: string | null = null;
      if (askFile) {
        const fd = new FormData();
        fd.append("file", askFile);
        const upRes = await fetch("/api/board/upload", { method: "POST", body: fd });
        const upData = (await upRes.json().catch(() => ({}))) as {
          data?: { mediaUrl?: string };
          error?: string;
        };
        if (!upRes.ok || !upData.data?.mediaUrl) {
          throw new Error(upData.error || "Görsel yüklenemedi.");
        }
        imageUrl = upData.data.mediaUrl;
      }

      const res = await fetch("/api/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          areaId: Number(askAreaId),
          title: askTitle.trim(),
          description: askDescription.trim(),
          imageUrl,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        data?: SnapQuestionRow;
        error?: string;
      };
      if (!res.ok || !data.data) {
        throw new Error(data.error || "Soru gönderilemedi.");
      }

      setAskTitle("");
      setAskDescription("");
      setAskFile(null);
      if (askPreviewUrl) {
        URL.revokeObjectURL(askPreviewUrl);
        setAskPreviewUrl(null);
      }
      setFeedback({ type: "ok", text: "Sorunuz öğretmenlere iletildi! Çözüm geldiğinde burada izleyebilirsiniz." });
      setTab("feed");
      await loadQuestions();
      await openQuestionDetail(data.data.id);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Soru gönderilirken bir hata oluştu.",
      });
    } finally {
      setSubmittingAsk(false);
    }
  };

  const handleLoadQuestionToBoard = async () => {
    const imageUrl = activeDetail?.question?.image_url;
    if (!imageUrl) {
      setFeedback({ type: "err", text: "Bu soruda tahtaya yansıtılacak görsel bulunmuyor." });
      return;
    }
    const actions = getBoardActions();
    if (!actions) return;
    await actions.loadBackgroundImage(imageUrl);
    setFeedback({ type: "ok", text: "Soru görseli Akıllı Tahta üzerine alındı. Şimdi çizerek anlatabilirsiniz." });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    setIsRecording(false);
  }, []);

  const startRecording = async () => {
    setFeedback(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setFeedback({ type: "err", text: "Tarayıcınız canlı video/ses kaydını desteklemiyor." });
      return;
    }

    const actions = getBoardActions();
    const canvas = actions?.getCanvasElement();
    if (recordMode === "video" && (!canvas || typeof canvas.captureStream !== "function")) {
      setFeedback({ type: "err", text: "Tahta videosu kaydı başlatılamadı." });
      return;
    }

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      activeStreamsRef.current = [micStream];

      let combinedStream: MediaStream;
      if (recordMode === "video" && canvas) {
        const canvasStream = canvas.captureStream(24);
        activeStreamsRef.current.push(canvasStream);
        combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...micStream.getAudioTracks(),
        ]);
      } else {
        combinedStream = micStream;
      }

      const preferredMime =
        recordMode === "video"
          ? MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
            ? "video/webm;codecs=vp9,opus"
            : "video/webm"
          : MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : "audio/webm";

      const recorder = new MediaRecorder(combinedStream, { mimeType: preferredMime });
      chunksRef.current = [];
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        cleanupRecordingStreams();
        const mimeType = recordMode === "video" ? "video/webm" : "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (recordedUrl) URL.revokeObjectURL(recordedUrl);
        setRecordedBlob(blob);
        setRecordedUrl(URL.createObjectURL(blob));
        setRecordedDuration(Math.max(1, recordSecondsRef.current));
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setIsRecording(true);

      const maxLimit = recordMode === "video" ? MAX_VIDEO_RECORD_SECONDS : MAX_AUDIO_RECORD_SECONDS;
      recordTimerRef.current = setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
        if (recordSecondsRef.current >= maxLimit) {
          stopRecording();
        }
      }, 1000);
    } catch {
      cleanupRecordingStreams();
      setFeedback({ type: "err", text: "Mikrofon izni verilmedi veya cihaz bulunamadı." });
    }
  };

  const clearRecording = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedBlob(null);
    setRecordedUrl(null);
    setRecordedDuration(0);
    setRecordSeconds(0);
  };

  const handleSubmitAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetail?.question || !isVerifiedTeacher) return;
    setFeedback(null);

    if (answerContent.trim().length < 5) {
      setFeedback({ type: "err", text: "Lütfen en az 5 karakterlik kısa bir çözüm özeti yazın." });
      return;
    }

    setSubmittingAnswer(true);
    try {
      let videoUrl: string | null = null;
      let audioUrl: string | null = null;

      if (recordedBlob) {
        const ext = "webm";
        const file = new File([recordedBlob], `tahta-cozum-${Date.now()}.${ext}`, {
          type: recordedBlob.type || (recordMode === "video" ? "video/webm" : "audio/webm"),
        });
        const fd = new FormData();
        fd.append("file", file);
        const upRes = await fetch("/api/board/upload", { method: "POST", body: fd });
        const upData = (await upRes.json().catch(() => ({}))) as {
          data?: { mediaUrl?: string };
          error?: string;
        };
        if (!upRes.ok || !upData.data?.mediaUrl) {
          throw new Error(upData.error || "Kayıt yüklenemedi.");
        }
        if (recordMode === "video") {
          videoUrl = upData.data.mediaUrl;
        } else {
          audioUrl = upData.data.mediaUrl;
        }
      }

      const res = await fetch("/api/answers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: activeDetail.question.id,
          content: answerContent.trim(),
          videoUrl,
          audioUrl,
          mediaDurationSec: recordedDuration > 0 ? recordedDuration : null,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Çözüm gönderilemedi.");
      }

      setAnswerContent("");
      clearRecording();
      setFeedback({ type: "ok", text: "Videolu/sesli çözümünüz öğrenciye gönderildi!" });
      setTab("feed");
      await openQuestionDetail(activeDetail.question.id);
      await loadQuestions();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Çözüm kaydedilirken hata oluştu.",
      });
    } finally {
      setSubmittingAnswer(false);
    }
  };

  if (!viewer) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Soru Sor · Öğretmenden Videolu &amp; Sesli Çözüm Al
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Tahtayı giriş yapmadan ücretsiz kullanabilirsiniz. Sorunuzu öğretmene göndermek veya videolu çözümleri izlemek için hesabınıza giriş yapın.
            </p>
          </div>
          <Link
            href="/auth?next=%2Fboard"
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-blue-700"
          >
            Giriş Yap / Kaydol
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Akıllı Tahta Soru &amp; Videolu Çözüm Merkezi
          </h2>
          <p className="text-xs font-medium text-slate-500">
            {isTeacher
              ? "Öğrenci sorularını tahtaya alın, çizerek sesli veya videolu anlatıp çözüm gönderin."
              : "Fotoğraf veya tahta çizimiyle sorunuzu gönderin; öğretmenler videolu ve sesli anlatımla çözsün."}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab("feed")}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              tab === "feed" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Sorular &amp; Çözümler
          </button>
          {canAsk && (
            <button
              type="button"
              onClick={() => setTab("ask")}
              className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                tab === "ask" ? "bg-blue-600 text-white" : "bg-blue-50 text-blue-700 hover:bg-blue-100"
              }`}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Soru Sor
            </button>
          )}
          {isTeacher && activeDetail?.question && (
            <button
              type="button"
              onClick={() => setTab("solve")}
              className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                tab === "solve" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              Tahtada Çöz
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: QUESTION FEED & DETAIL */}
      {tab === "feed" && (
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  filterMode === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                Tümü
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("open")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  filterMode === "open" ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                Çözüm Bekleyenler
              </button>
              {canAsk && (
                <button
                  type="button"
                  onClick={() => setFilterMode("mine")}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                    filterMode === "mine" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  Sorularım
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadQuestions()}
                title="Yenile"
                className="ml-auto rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingQuestions ? "animate-spin" : ""}`} />
              </button>
            </div>

            {filterMode !== "mine" && (
              <select
                value={selectedAreaFilter}
                onChange={(e) => setSelectedAreaFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="">Tüm Branşlar</option>
                {areas.map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.area_name}
                  </option>
                ))}
              </select>
            )}

            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {loadingQuestions ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sorular yükleniyor...
                </div>
              ) : questions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  Bu filtrede henüz soru bulunmuyor.
                </div>
              ) : (
                questions.map((q) => {
                  const isSelected = activeDetail?.question?.id === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => void openQuestionDetail(q.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSelected
                          ? "border-blue-500 bg-blue-50/60"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {areaNameById.get(q.area_id) ?? "Genel"}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            q.is_resolved
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {q.is_resolved ? "Çözüldü" : "Yanıt Bekliyor"}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-1 text-xs font-black text-slate-900">{q.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{q.description}</p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            {loadingDetail ? (
              <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Soru ve çözümler yükleniyor...
              </div>
            ) : !activeDetail?.question ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <PenTool className="h-7 w-7 text-slate-400" />
                <p className="mt-2 text-xs font-bold text-slate-700">
                  Soldan bir soru seçin veya yeni soru gönderin
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Öğretmenlerin tahtada kaydettiği videolu ve sesli anlatımları buradan izleyebilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                      {areaNameById.get(activeDetail.question.area_id) ?? "Genel"}
                    </span>
                    <h3 className="mt-1.5 text-sm font-black text-slate-900">
                      {activeDetail.question.title}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-700">
                      {activeDetail.question.description}
                    </p>
                  </div>
                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleLoadQuestionToBoard();
                        setTab("solve");
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
                    >
                      <Video className="h-3.5 w-3.5" />
                      Tahtaya Al &amp; Anlat
                    </button>
                  )}
                </div>

                {activeDetail.question.image_url && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                    <img
                      src={activeDetail.question.image_url}
                      alt={activeDetail.question.title}
                      className="max-h-72 w-full rounded-lg object-contain"
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Öğretmen Çözümleri ({activeDetail.answers.length})
                  </h4>
                  {activeDetail.answers.length === 0 ? (
                    <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                      Henüz çözüm eklenmemiş.
                    </p>
                  ) : (
                    activeDetail.answers.map((ans) => {
                      const teacherName = ans.teacher_name ?? ans.teacher?.full_name ?? "Öğretmen";
                      const verified = Boolean(ans.teacher_verified ?? ans.teacher?.is_verified);
                      return (
                        <div key={ans.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1 font-black text-slate-900">
                              {teacherName}
                              {verified && <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />}
                            </span>
                            {ans.media_duration_sec ? (
                              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                {ans.media_duration_sec} sn
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs leading-5 text-slate-700">{ans.content}</p>
                          {ans.video_url && (
                            <video
                              controls
                              playsInline
                              src={ans.video_url}
                              className="w-full max-h-80 rounded-lg border border-slate-200 bg-slate-900"
                            />
                          )}
                          {ans.audio_url && (
                            <audio controls src={ans.audio_url} className="w-full" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: STUDENT ASK QUESTION */}
      {tab === "ask" && canAsk && (
        <form onSubmit={handleSubmitQuestion} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Ders / Branş</label>
              <select
                value={askAreaId}
                onChange={(e) => setAskAreaId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
              >
                {areas.map((area) => (
                  <option key={area.id} value={String(area.id)}>
                    {area.area_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Soru Başlığı</label>
              <input
                type="text"
                value={askTitle}
                onChange={(e) => setAskTitle(e.target.value)}
                placeholder="Örn: İkinci dereceden eşitsizlik sorusu"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Takıldığın Yer</label>
            <textarea
              rows={3}
              value={askDescription}
              onChange={(e) => setAskDescription(e.target.value)}
              placeholder="Soruda nereye kadar geldiğini veya anlamadığın adımı kısaca yaz..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
              <ImagePlus className="h-4 w-4 text-blue-600" />
              <span>Fotoğraf Yükle</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleAskFileChange(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="button"
              onClick={() => void handleCaptureBoardAsQuestion()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100"
            >
              <Camera className="h-4 w-4" />
              <span>Tahtadaki Çizimi Ekle</span>
            </button>

            {askPreviewUrl && (
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(askPreviewUrl);
                  setAskPreviewUrl(null);
                  setAskFile(null);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-bold text-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Görseli Kaldır
              </button>
            )}
          </div>

          {askPreviewUrl && (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
              <img src={askPreviewUrl} alt="Soru önizleme" className="max-h-56 rounded-lg object-contain" />
            </div>
          )}

          <button
            type="submit"
            disabled={submittingAsk}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {submittingAsk ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Soruyu Öğretmenlere Gönder</span>
          </button>
        </form>
      )}

      {/* TAB 3: TEACHER VIDEO & VOICE STUDIO */}
      {tab === "solve" && isTeacher && activeDetail?.question && (
        <form onSubmit={handleSubmitAnswer} className="mt-4 space-y-4">
          {!isVerifiedTeacher && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              Videolu veya sesli çözüm göndermek için öğretmen hesabınızın onaylı olması gerekir.
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div>
              <p className="text-xs font-black text-slate-900">Seçili Soru: {activeDetail.question.title}</p>
              <p className="text-[11px] text-slate-500">
                Önce soruyu Akıllı Tahta üzerine alıp çizerek anlatım kaydını başlatabilirsiniz.
              </p>
            </div>
            {activeDetail.question.image_url && (
              <button
                type="button"
                onClick={() => void handleLoadQuestionToBoard()}
                className="rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50"
              >
                Soruyu Tahtaya Yansıt ↑
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setRecordMode("video")}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    recordMode === "video"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  <Film className="h-3.5 w-3.5" />
                  Tahta Videosu + Ses (max 30 sn)
                </button>
                <button
                  type="button"
                  disabled={isRecording}
                  onClick={() => setRecordMode("audio")}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    recordMode === "audio"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" />
                  Sadece Sesli Anlatım (max 60 sn)
                </button>
              </div>

              {isRecording && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-black text-rose-700">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
                  KAYIT {formatTimer(recordSeconds)} /{" "}
                  {formatTimer(recordMode === "video" ? MAX_VIDEO_RECORD_SECONDS : MAX_AUDIO_RECORD_SECONDS)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isRecording ? (
                <button
                  type="button"
                  onClick={() => void startRecording()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white shadow-sm hover:bg-rose-700"
                >
                  {recordMode === "video" ? <Video className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{recordedUrl ? "Yeniden Kaydet" : "Kaydı Başlat"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecording}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-black text-white"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Kaydı Durdur</span>
                </button>
              )}

              {recordedUrl && !isRecording && (
                <button
                  type="button"
                  onClick={clearRecording}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Kaydı Sil
                </button>
              )}
            </div>

            {recordedUrl && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                {recordMode === "video" ? (
                  <video controls src={recordedUrl} className="w-full max-h-72 rounded-lg bg-slate-900" />
                ) : (
                  <audio controls src={recordedUrl} className="w-full" />
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Yazılı Çözüm Özeti</label>
            <textarea
              rows={3}
              value={answerContent}
              onChange={(e) => setAnswerContent(e.target.value)}
              placeholder="Öğrencinin dikkat etmesi gereken formülü veya kısa özeti yazın..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={submittingAnswer || isRecording || !isVerifiedTeacher}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {submittingAnswer ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Çözümü Öğrenciye Gönder</span>
          </button>
        </form>
      )}
    </section>
  );
}
