"use client";

import {
  AlertTriangle,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Film,
  GraduationCap,
  Hand,
  ImagePlus,
  Loader2,
  Lock,
  MessageSquarePlus,
  Mic,
  PenTool,
  RefreshCw,
  Rocket,
  Send,
  Square,
  Star,
  Trash2,
  User,
  Video,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type ActiveSolveQuestionInfo,
  type SmartBoardBridgeActions,
} from "./smart-board-client";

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
  author_avatar?: string | null;
  area_id: number;
  grade_level?: string | null;
  subject?: string | null;
  topic?: string | null;
  title: string;
  description: string;
  image_url: string | null;
  wants_video_solution?: boolean;
  is_resolved: boolean;
  claimed_by?: string | null;
  claimed_by_name?: string | null;
  claimed_at?: string | null;
  claim_expires_at?: string | null;
  followup_pending?: boolean;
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
  student_rating?: number | null;
  student_understood_at?: string | null;
  solve_duration_minutes?: number | null;
  published_post_id?: string | null;
  teacher_stats?: {
    solved_count: number;
    rating_count: number;
    avg_rating: number | null;
    avg_solve_minutes: number | null;
  } | null;
  created_at: string;
};

type QuestionFollowupRow = {
  id: string;
  question_id: string;
  sender_id: string;
  sender_role: "student" | "parent" | "teacher";
  sender_name?: string | null;
  message: string;
  video_url: string | null;
  audio_url: string | null;
  media_duration_sec: number | null;
  student_rating?: number | null;
  student_understood_at?: string | null;
  solve_duration_minutes?: number | null;
  published_post_id?: string | null;
  teacher_stats?: {
    solved_count: number;
    rating_count: number;
    avg_rating: number | null;
    avg_solve_minutes: number | null;
  } | null;
  created_at: string;
};

type QuestionDetailPayload = {
  question: SnapQuestionRow | null;
  answers: QuestionAnswerRow[];
  followups?: QuestionFollowupRow[];
};

type StudioTab = "feed" | "ask" | "notebook" | "solve";
type RecordMode = "video" | "audio";

const GRADE_OPTIONS = [
  "4. Sınıf",
  "5. Sınıf",
  "6. Sınıf",
  "7. Sınıf",
  "8. Sınıf (LGS)",
  "9. Sınıf",
  "10. Sınıf",
  "11. Sınıf",
  "12. Sınıf (YKS)",
  "TYT",
  "AYT",
  "Mezun",
] as const;

const MAX_VIDEO_RECORD_SECONDS = 120;
const MAX_AUDIO_RECORD_SECONDS = 120;

function formatTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SmartBoardQaStudio({
  areas,
  viewer,
  getBoardActions,
  initialQuestionId = null,
  onSelectSolveQuestion,
  refreshTrigger = 0,
}: {
  areas: BoardAreaOption[];
  viewer: BoardViewerInfo | null;
  getBoardActions: () => SmartBoardBridgeActions | null;
  initialQuestionId?: string | null;
  onSelectSolveQuestion?: (q: ActiveSolveQuestionInfo) => void;
  refreshTrigger?: number;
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
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Ask Question State (Mandatory: Sınıf, Ders, Konu)
  const defaultAskAreaId = useMemo(() => {
    if (viewer && viewer.interestAreaIds.length > 0) {
      return String(viewer.interestAreaIds[0]);
    }
    return areas[0] ? String(areas[0].id) : "";
  }, [areas, viewer]);

  const [askGradeLevel, setAskGradeLevel] = useState<string>("");
  const [askAreaId, setAskAreaId] = useState(defaultAskAreaId);
  const [askTopic, setAskTopic] = useState("");
  const [askTitle, setAskTitle] = useState("");
  const [askDescription, setAskDescription] = useState("");
  const [askWantsVideo, setAskWantsVideo] = useState(true);

  // Prefill from Written Exam Practice ("Tahtada Çöz / Sor") query params
  useEffect(() => {
    if (typeof window === "undefined" || !canAsk) return;
    const params = new URLSearchParams(window.location.search);
    const pTitle = params.get("askTitle");
    const pDesc = params.get("askDescription");
    const pGrade = params.get("askGrade");
    const pTopic = params.get("askTopic");
    if (pTitle || pDesc) {
      if (pTitle) setAskTitle(pTitle);
      if (pDesc) setAskDescription(pDesc);
      if (pGrade) setAskGradeLevel(pGrade);
      if (pTopic) setAskTopic(pTopic);
      setTab("ask");
    }
  }, [canAsk]);
  const [askFile, setAskFile] = useState<File | null>(null);
  const [askPreviewUrl, setAskPreviewUrl] = useState<string | null>(null);
  const [submittingAsk, setSubmittingAsk] = useState(false);

  // Claim + Teacher Video / Audio Recording State
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [recordMode, setRecordMode] = useState<RecordMode>("video");
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [recordedDuration, setRecordedDuration] = useState<number>(0);
  const [answerContent, setAnswerContent] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);

  // Follow-up Q&A, Rating & Explore Publish State
  const [followupText, setFollowupText] = useState("");
  const [submittingFollowup, setSubmittingFollowup] = useState(false);
  const [ratingSubmittingId, setRatingSubmittingId] = useState<string | null>(null);
  const [publishingExploreId, setPublishingExploreId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const activeStreamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordSecondsRef = useRef<number>(0);
  const initialLoadedRef = useRef(false);
  const activeDetailIdRef = useRef<string | null>(null);
  activeDetailIdRef.current = activeDetail?.question?.id ?? null;

  const areaNameById = useMemo(() => {
    const map = new Map<number, string>();
    for (const area of areas) {
      map.set(area.id, area.area_name);
    }
    return map;
  }, [areas]);

  const teacherVisibleAreas = useMemo(() => {
    if (!isTeacher || !viewer || viewer.interestAreaIds.length === 0) return areas;
    const set = new Set(viewer.interestAreaIds);
    return areas.filter((a) => set.has(a.id));
  }, [areas, isTeacher, viewer]);

  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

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

  const openQuestionDetail = useCallback(async (questionId: string): Promise<QuestionDetailPayload | null> => {
    setLoadingDetail(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/questions?questionId=${encodeURIComponent(questionId)}`, {
        cache: "no-store",
      });
      const payload = (await res.json().catch(() => ({}))) as { data?: QuestionDetailPayload };
      if (res.ok && payload.data?.question) {
        setActiveDetail(payload.data);
        return payload.data;
      }
      return null;
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    void loadQuestions();
    if (activeDetailIdRef.current) {
      void openQuestionDetail(activeDetailIdRef.current);
    }
  }, [loadQuestions, openQuestionDetail, refreshTrigger]);

  useEffect(() => {
    if (viewer && initialQuestionId && !initialLoadedRef.current) {
      initialLoadedRef.current = true;
      void openQuestionDetail(initialQuestionId);
    }
  }, [initialQuestionId, openQuestionDetail, viewer]);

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

  const askTagsReady =
    askGradeLevel.trim().length >= 2 &&
    askAreaId.trim().length > 0 &&
    askTopic.trim().length >= 2;

  const handleSubmitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewer) return;
    setFeedback(null);

    if (!askTagsReady) {
      setFeedback({
        type: "err",
        text: "Sınıf, Ders ve Konu etiketlerinin tamamını seçmeden/yazmadan soru gönderemezsiniz.",
      });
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
          gradeLevel: askGradeLevel.trim(),
          topic: askTopic.trim(),
          title: askTitle.trim(),
          description: askDescription.trim(),
          imageUrl,
          wantsVideoSolution: askWantsVideo,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        data?: SnapQuestionRow;
        error?: string;
      };
      if (!res.ok || !data.data) {
        throw new Error(data.error || "Soru gönderilemedi.");
      }

      setAskTopic("");
      setAskTitle("");
      setAskDescription("");
      setAskFile(null);
      if (askPreviewUrl) {
        URL.revokeObjectURL(askPreviewUrl);
        setAskPreviewUrl(null);
      }
      setFeedback({
        type: "ok",
        text: "Sorunuz ilgili branş öğretmenlerine Akıllı Tahta bildirimi olarak iletildi!",
      });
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

  const handleClaimQuestion = async (questionId: string) => {
    setFeedback(null);
    setClaimingId(questionId);
    try {
      const res = await fetch("/api/questions/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Soru kabul edilemedi.");
      }

      const detail = await openQuestionDetail(questionId);
      await loadQuestions();

      const q = detail?.question;
      if (q) {
        onSelectSolveQuestion?.({
          id: q.id,
          title: q.title,
          gradeLevel: q.grade_level,
          subject: q.subject ?? areaNameById.get(q.area_id) ?? null,
          topic: q.topic,
        });
        if (q.image_url) {
          const actions = getBoardActions();
          if (actions) {
            await actions.loadBackgroundImage(q.image_url);
          }
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }

      setFeedback({
        type: "ok",
        text: "Soru kabul edildi ve Akıllı Tahta'ya açıldı! 20 dakika içinde anlatıp gönderin.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Soru kabul edilemedi.",
      });
    } finally {
      setClaimingId(null);
    }
  };

  const handleLoadQuestionToBoard = async () => {
    const q = activeDetail?.question;
    if (!q) return;
    onSelectSolveQuestion?.({
      id: q.id,
      title: q.title,
      gradeLevel: q.grade_level,
      subject: q.subject ?? areaNameById.get(q.area_id) ?? null,
      topic: q.topic,
    });
    if (q.image_url) {
      const actions = getBoardActions();
      if (actions) {
        await actions.loadBackgroundImage(q.image_url);
      }
    }
    setFeedback({
      type: "ok",
      text: "Soru Akıllı Tahta'ya alındı! Yukarıdaki 'Video + Ses Kaydını Başlat' ile anlatıp bitirdiğinizde çözüm öğrenciye otomatik gönderilir.",
    });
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

    if (!recordedBlob) {
      setFeedback({
        type: "err",
        text: "Lütfen Akıllı Tahta'dan videolu veya sesli anlatım kaydınızı ekleyin.",
      });
      return;
    }

    if (answerContent.trim().length < 5) {
      setFeedback({ type: "err", text: "Lütfen en az 5 karakterlik kısa bir çözüm özeti yazın." });
      return;
    }

    setSubmittingAnswer(true);
    try {
      const file = new File([recordedBlob], `tahta-cozum-${Date.now()}.webm`, {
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

      const videoUrl = recordMode === "video" ? upData.data.mediaUrl : null;
      const audioUrl = recordMode === "audio" ? upData.data.mediaUrl : null;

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
      setFeedback({ type: "ok", text: "Videolu/sesli çözümünüz ilgili öğrenciye iletildi!" });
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

  const handleRateAnswer = async (answerId: string, rating: number) => {
    setFeedback(null);
    setRatingSubmittingId(answerId);
    try {
      const res = await fetch("/api/answers/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerId, rating }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Puanlama kaydedilemedi.");
      }
      setFeedback({
        type: "ok",
        text: `Harika! Çözümü anladığınızı onayladınız ve öğretmene ${rating}⭐ verdiniz.`,
      });
      if (activeDetail?.question?.id) {
        await openQuestionDetail(activeDetail.question.id);
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Puanlama kaydedilemedi.",
      });
    } finally {
      setRatingSubmittingId(null);
    }
  };

  const handlePublishToExplore = async (answerId: string) => {
    setFeedback(null);
    setPublishingExploreId(answerId);
    try {
      const res = await fetch("/api/board/publish-explore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        data?: { postId?: string };
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || "Keşfet'te paylaşılamadı.");
      }
      setFeedback({
        type: "ok",
        text: "Tahta çözüm videonuz (öğrenci adı gizlenerek) Keşfet'te paylaşıldı!",
      });
      if (activeDetail?.question?.id) {
        await openQuestionDetail(activeDetail.question.id);
      }
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Keşfet'te paylaşılamadı.",
      });
    } finally {
      setPublishingExploreId(null);
    }
  };

  const handleSendFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDetail?.question) return;
    setFeedback(null);
    if (followupText.trim().length < 3) {
      setFeedback({ type: "err", text: "Mesaj en az 3 karakter olmalıdır." });
      return;
    }

    setSubmittingFollowup(true);
    try {
      const res = await fetch("/api/questions/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: activeDetail.question.id,
          message: followupText.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Takip mesajı gönderilemedi.");
      }
      setFollowupText("");
      setFeedback({
        type: "ok",
        text: isTeacher
          ? "Yanıtınız öğrenciye iletildi."
          : "Sorunuz öğretmenimize iletildi; yanıt vermesi zorunludur.",
      });
      await openQuestionDetail(activeDetail.question.id);
      await loadQuestions();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Mesaj gönderilemedi.",
      });
    } finally {
      setSubmittingFollowup(false);
    }
  };

  if (!viewer) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">
              Akıllı Tahta · Soru Sor &amp; Videolu/Sesli Çözüm Al
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Tahtayı giriş yapmadan ücretsiz kullanabilirsiniz. Sınıf, ders ve konu etiketli soru sormak veya çözümleri izlemek için giriş yapın.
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

  const qDetail = activeDetail?.question ?? null;
  const claimExpiresMs = qDetail?.claim_expires_at ? new Date(qDetail.claim_expires_at).getTime() : 0;
  const isClaimActive = Boolean(qDetail && !qDetail.is_resolved && qDetail.claimed_by && claimExpiresMs > nowMs);
  const isClaimedByMe = Boolean(isClaimActive && qDetail?.claimed_by === viewer.id);
  const isClaimedByOther = Boolean(isClaimActive && qDetail?.claimed_by && qDetail.claimed_by !== viewer.id);
  const claimRemainingSec = isClaimActive ? Math.max(0, Math.floor((claimExpiresMs - nowMs) / 1000)) : 0;

  const isSolvingTeacher = Boolean(
    isVerifiedTeacher &&
      qDetail &&
      (qDetail.claimed_by === viewer.id ||
        (activeDetail?.answers ?? []).some((a) => a.teacher_id === viewer.id)),
  );
  const canFollowup = Boolean(
    qDetail &&
      (activeDetail?.answers ?? []).length > 0 &&
      (qDetail.author_id === viewer.id || isSolvingTeacher),
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-black text-slate-900">
            Akıllı Tahta Soru &amp; Videolu Çözüm Merkezi
          </h2>
          <p className="text-xs font-medium text-slate-500">
            {isTeacher
              ? "Branşınıza gelen soruları ilk kabul eden 20 dk içinde videolu/sesli çözer; takip sorularına yanıt zorunludur."
              : "Sınıf, ders ve konu etiketleyerek soru gönderin; ilgili öğretmen 20 dk içinde videolu/sesli çözsün."}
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
            {isTeacher ? "Branş Soruları" : "Sorularım & Çözümler"}
          </button>
          {canAsk && (
            <>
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
              <button
                type="button"
                onClick={() => {
                  setFilterMode("mine");
                  setTab("notebook");
                }}
                className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  tab === "notebook"
                    ? "bg-violet-600 text-white"
                    : "bg-violet-50 text-violet-700 hover:bg-violet-100"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Hata Defterim
              </button>
            </>
          )}
          {isTeacher && qDetail && !qDetail.is_resolved && isClaimedByMe && (
            <button
              type="button"
              onClick={() => setTab("solve")}
              className={`flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                tab === "solve" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              }`}
            >
              <Video className="h-3.5 w-3.5" />
              Tahtada Çöz ({formatTimer(claimRemainingSec)})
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
                <option value="">{isTeacher ? "Branşlarımdaki Tüm Sorular" : "Tüm Dersler"}</option>
                {(isTeacher ? teacherVisibleAreas : areas).map((a) => (
                  <option key={a.id} value={String(a.id)}>
                    {a.area_name}
                  </option>
                ))}
              </select>
            )}

            <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {loadingQuestions ? (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sorular yükleniyor...
                </div>
              ) : questions.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  {isTeacher
                    ? "Branşınıza atanmış açık soru henüz yok."
                    : "Henüz sorduğunuz bir soru yok."}
                </div>
              ) : (
                questions.map((q) => {
                  const isSelected = qDetail?.id === q.id;
                  const qExp = q.claim_expires_at ? new Date(q.claim_expires_at).getTime() : 0;
                  const qClaimed = !q.is_resolved && q.claimed_by && qExp > nowMs;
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
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap gap-1">
                          {q.grade_level && (
                            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                              {q.grade_level}
                            </span>
                          )}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {q.subject ?? areaNameById.get(q.area_id) ?? "Genel"}
                          </span>
                          {q.topic && (
                            <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
                              {q.topic}
                            </span>
                          )}
                          {q.wants_video_solution && (
                            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              🎬 Videolu İstendi
                            </span>
                          )}
                        </div>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            q.followup_pending
                              ? "bg-rose-100 text-rose-800"
                              : q.is_resolved
                                ? "bg-emerald-100 text-emerald-700"
                                : qClaimed
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {q.followup_pending
                            ? "Takip Sorusu Var"
                            : q.is_resolved
                              ? "Çözüldü"
                              : qClaimed
                                ? "Çözülüyor"
                                : "Yanıt Bekliyor"}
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
            ) : !qDetail ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                <PenTool className="h-7 w-7 text-slate-400" />
                <p className="mt-2 text-xs font-bold text-slate-700">
                  Soldan bir soru seçin veya yeni soru gönderin
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  Sınıf, ders ve konu etiketli sorular yalnızca ilgili branş öğretmenlerine gider.
                </p>
              </div>
            ) : (
              <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap gap-1.5">
                      {qDetail.grade_level && (
                        <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                          {qDetail.grade_level}
                        </span>
                      )}
                      <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                        {qDetail.subject ?? areaNameById.get(qDetail.area_id) ?? "Genel"}
                      </span>
                      {qDetail.topic && (
                        <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-800">
                          {qDetail.topic}
                        </span>
                      )}
                      {qDetail.wants_video_solution && (
                        <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          🎬 Öğrenci Videolu Çözüm İstedi
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-sm font-black text-slate-900">{qDetail.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-slate-700">{qDetail.description}</p>
                  </div>

                  {/* Teacher Claim / 20-Minute SLA Controls */}
                  {isTeacher && !qDetail.is_resolved && (
                    <div className="flex flex-col items-end gap-1.5">
                      {isClaimedByMe ? (
                        <>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-black text-emerald-800">
                            <Clock className="h-3.5 w-3.5" />
                            Kalan Süre: {formatTimer(claimRemainingSec)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void handleLoadQuestionToBoard();
                              setTab("solve");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-black text-white shadow-sm hover:bg-emerald-700"
                          >
                            <Video className="h-3.5 w-3.5" />
                            Tahtaya Al &amp; Çöz
                          </button>
                        </>
                      ) : isClaimedByOther ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900">
                          <Lock className="h-3.5 w-3.5" />
                          Başka öğretmen çözüyor ({formatTimer(claimRemainingSec)})
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={claimingId === qDetail.id}
                          onClick={() => void handleClaimQuestion(qDetail.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-black text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
                        >
                          {claimingId === qDetail.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Hand className="h-3.5 w-3.5" />
                          )}
                          Soruyu Kabul Et (20 Dk Süre)
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {qDetail.image_url && (
                  <div className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2">
                    <img
                      src={qDetail.image_url}
                      alt={qDetail.title}
                      className="max-h-72 w-full rounded-lg object-contain"
                    />
                  </div>
                )}

                <div className="space-y-2.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-600">
                    Öğretmen Çözümleri ({activeDetail?.answers.length ?? 0})
                  </h4>
                  {(activeDetail?.answers ?? []).length === 0 ? (
                    <p className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-500">
                      {isClaimActive
                        ? "Öğretmen şu anda 20 dakikalık süre içinde çözümü hazırlıyor."
                        : "Henüz çözüm eklenmemiş."}
                    </p>
                  ) : (
                    (activeDetail?.answers ?? []).map((ans) => {
                      const teacherName = ans.teacher_name ?? ans.teacher?.full_name ?? "Öğretmen";
                      const verified = Boolean(ans.teacher_verified ?? ans.teacher?.is_verified);
                      const stats = ans.teacher_stats;
                      const isStudentOwner = qDetail.author_id === viewer.id;
                      const isMyAnswer = ans.teacher_id === viewer.id;
                      return (
                        <div key={ans.id} className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="flex items-center gap-1 font-black text-slate-900">
                                {teacherName}
                                {verified && <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />}
                              </span>
                              {stats && (stats.avg_solve_minutes || stats.avg_rating) && (
                                <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  {stats.avg_solve_minutes ? `⚡ Ort. ${stats.avg_solve_minutes} dk` : ""}
                                  {stats.avg_solve_minutes && stats.avg_rating ? " · " : ""}
                                  {stats.avg_rating ? `⭐ ${stats.avg_rating} (${stats.rating_count})` : ""}
                                </span>
                              )}
                            </div>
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

                          {/* Student Rating & Understood + Teacher Private Lesson Bridge */}
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                            {isStudentOwner ? (
                              ans.student_rating ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Anlaşıldı · Verilen Puan: {ans.student_rating}⭐
                                </span>
                              ) : (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-[11px] font-bold text-slate-700">
                                    ✅ Anladım, puanla:
                                  </span>
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      disabled={ratingSubmittingId === ans.id}
                                      onClick={() => void handleRateAnswer(ans.id, star)}
                                      className="inline-flex items-center gap-0.5 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                                    >
                                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                      {star}
                                    </button>
                                  ))}
                                </div>
                              )
                            ) : (
                              <span />
                            )}

                            <div className="flex flex-wrap items-center gap-1.5">
                              {isStudentOwner && (
                                <>
                                  <Link
                                    href={`/profile/${ans.teacher_id}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                  >
                                    <User className="h-3 w-3" />
                                    Öğretmen Profili
                                  </Link>
                                  <Link
                                    href={`/teacher/lessons?user=${ans.teacher_id}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-black text-slate-950 hover:bg-amber-300"
                                  >
                                    <GraduationCap className="h-3 w-3" />
                                    Özel Ders Al
                                  </Link>
                                </>
                              )}

                              {isMyAnswer && ans.video_url && (
                                ans.published_post_id ? (
                                  <Link
                                    href={`/post/${ans.published_post_id}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3 w-3" />
                                    Keşfet&apos;te Paylaşıldı
                                  </Link>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={publishingExploreId === ans.id}
                                    onClick={() => void handlePublishToExplore(ans.id)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
                                  >
                                    {publishingExploreId === ans.id ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Rocket className="h-3 w-3" />
                                    )}
                                    Keşfet&apos;te Paylaş
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* TOPIC MINI QUIZ REINFORCEMENT */}
                {qDetail.is_resolved && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50/70 p-3">
                    <div>
                      <p className="text-xs font-black text-cyan-950">
                        🎯 Konuyu Pekiştir: {qDetail.topic ?? qDetail.subject ?? "Bu Konu"}
                      </p>
                      <p className="text-[11px] font-medium text-cyan-800">
                        Çözümü izledikten sonra ilgili dersten mini test çözerek konuyu kalıcı hale getir.
                      </p>
                    </div>
                    <Link
                      href={`/learn?areaId=${qDetail.area_id}${qDetail.topic ? `&topic=${encodeURIComponent(qDetail.topic)}` : ""}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-cyan-700 px-3 py-1.5 text-xs font-black text-white hover:bg-cyan-800"
                    >
                      Test Çöz →
                    </Link>
                  </div>
                )}

                {/* FOLLOW-UP Q&A THREAD */}
                {canFollowup && (
                  <div className="space-y-2.5 rounded-xl border border-indigo-100 bg-white p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-black text-slate-900">
                        Çözüm Hakkında Öğretmene Soru Sor
                      </h4>
                      {qDetail.followup_pending && isSolvingTeacher && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-black text-rose-800">
                          <AlertTriangle className="h-3 w-3" />
                          Yanıt Vermek Zorunlu
                        </span>
                      )}
                    </div>

                    {(activeDetail?.followups ?? []).length > 0 && (
                      <div className="space-y-2 max-h-52 overflow-y-auto">
                        {(activeDetail?.followups ?? []).map((f) => (
                          <div
                            key={f.id}
                            className={`rounded-lg p-2.5 text-xs ${
                              f.sender_role === "teacher"
                                ? "bg-emerald-50 border border-emerald-200 text-emerald-950"
                                : "bg-blue-50 border border-blue-200 text-blue-950"
                            }`}
                          >
                            <p className="text-[10px] font-black uppercase tracking-wide opacity-75">
                              {f.sender_role === "teacher" ? "Öğretmen Yanıtı" : "Öğrenci Takip Sorusu"}
                              {f.sender_name ? ` · ${f.sender_name}` : ""}
                            </p>
                            <p className="mt-1 leading-5">{f.message}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleSendFollowup} className="flex gap-2">
                      <input
                        type="text"
                        value={followupText}
                        onChange={(e) => setFollowupText(e.target.value)}
                        placeholder={
                          isSolvingTeacher
                            ? "Öğrencinin takip sorusunu yanıtlayın..."
                            : "Anlamadığınız adımı öğretmene sorun..."
                        }
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
                      />
                      <button
                        type="submit"
                        disabled={submittingFollowup}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-black text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {submittingFollowup ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                        Gönder
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1B: STUDENT HATA DEFTERİM (ERROR NOTEBOOK GROUPED BY GRADE + SUBJECT + TOPIC) */}
      {tab === "notebook" && canAsk && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-100 bg-violet-50/70 px-3.5 py-2.5">
            <div>
              <p className="text-xs font-black text-violet-950">📓 Kişisel Hata Defterim</p>
              <p className="text-[11px] text-violet-800">
                Sorduğunuz tüm sorular Sınıf, Ders ve Konu etiketlerine göre gruplanır; sınav öncesi çözümleri buradan tekrar izleyebilirsiniz.
              </p>
            </div>
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-black text-violet-800 shadow-2xs">
              Toplam {questions.length} Soru
            </span>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Hata defteriniz henüz boş. &quot;Soru Sor&quot; sekmesinden etiketli bir soru gönderdiğinizde burada otomatik gruplanır.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(
                questions.reduce<Record<string, SnapQuestionRow[]>>((acc, q) => {
                  const key = [
                    q.grade_level || "Genel",
                    q.subject ?? areaNameById.get(q.area_id) ?? "Ders",
                    q.topic || "Genel Konu",
                  ].join(" · ");
                  acc[key] = acc[key] ?? [];
                  acc[key].push(q);
                  return acc;
                }, {}),
              ).map(([groupLabel, groupItems]) => {
                const solvedCount = groupItems.filter((i) => i.is_resolved).length;
                return (
                  <div
                    key={groupLabel}
                    className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-black text-slate-900">{groupLabel}</h3>
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        {solvedCount}/{groupItems.length} Çözüldü
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {groupItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setTab("feed");
                            void openQuestionDetail(item.id);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left text-xs hover:border-blue-400"
                        >
                          <span className="truncate font-bold text-slate-800">{item.title}</span>
                          <span className="shrink-0 text-[10px] font-bold text-blue-600">
                            {item.is_resolved ? "Çözümü İzle →" : "Bekliyor"}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STUDENT ASK QUESTION (MANDATORY GRADE + SUBJECT + TOPIC) */}
      {tab === "ask" && canAsk && (
        <form onSubmit={handleSubmitQuestion} className="mt-4 space-y-3">
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs font-semibold text-blue-900">
            Soru göndermek için <strong>Sınıf</strong>, <strong>Ders</strong> ve <strong>Konu</strong> etiketlerinin tamamı zorunludur. Sorunuz yalnızca o dersin onaylı öğretmenlerine Akıllı Tahta bildirimi olarak iletilir.
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Sınıf / Kademe <span className="text-rose-600">*</span>
              </label>
              <select
                value={askGradeLevel}
                onChange={(e) => setAskGradeLevel(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="">Sınıf seçin...</option>
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Ders <span className="text-rose-600">*</span>
              </label>
              <select
                value={askAreaId}
                onChange={(e) => setAskAreaId(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="">Ders seçin...</option>
                {areas.map((area) => (
                  <option key={area.id} value={String(area.id)}>
                    {area.area_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Konu <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={askTopic}
                onChange={(e) => setAskTopic(e.target.value)}
                required
                placeholder="Örn: İkinci Dereceden Eşitsizlikler"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Soru Başlığı</label>
            <input
              type="text"
              value={askTitle}
              onChange={(e) => setAskTitle(e.target.value)}
              placeholder="Örn: Kökler tablosunda işaret hatası yapıyorum"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 outline-none focus:border-blue-500"
            />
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

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-100">
            <input
              type="checkbox"
              checked={askWantsVideo}
              onChange={(e) => setAskWantsVideo(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>🎬 Öğretmenden videolu &amp; sesli anlatım istiyorum</span>
          </label>

          <button
            type="submit"
            disabled={submittingAsk || !askTagsReady}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-black text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {submittingAsk ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>Soruyu İlgili Öğretmenlere Gönder</span>
          </button>
        </form>
      )}

      {/* TAB 3: TEACHER VIDEO & VOICE STUDIO */}
      {tab === "solve" && isTeacher && qDetail && isClaimedByMe && (
        <form onSubmit={handleSubmitAnswer} className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
            <div>
              <p className="text-xs font-black text-emerald-950">
                Seçili Soru: {qDetail.title}
              </p>
              <p className="text-[11px] font-semibold text-emerald-800">
                Kalan çözüm süresi: <strong>{formatTimer(claimRemainingSec)}</strong> — Tahtada çizerek videolu/sesli anlatıp gönderin.
              </p>
            </div>
            {qDetail.image_url && (
              <button
                type="button"
                onClick={() => void handleLoadQuestionToBoard()}
                className="rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                Soruyu Tahtaya Yansıt ↑
              </button>
            )}
          </div>

          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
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
                  Tahta Videosu + Ses (max 120 sn)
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
                  Sadece Sesli Anlatım (max 120 sn)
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
            disabled={submittingAnswer || isRecording || !isVerifiedTeacher || !recordedBlob}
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
