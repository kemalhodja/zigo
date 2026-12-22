"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type BoardRecordMode = "video" | "audio";

export const MAX_BOARD_VIDEO_SECONDS = 120;
export const MAX_BOARD_AUDIO_SECONDS = 120;

export function formatBoardTimer(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function useBoardVideoRecorder({
  onComplete,
  onError,
}: {
  onComplete: (result: { blob: Blob; durationSec: number; mode: BoardRecordMode }) => void | Promise<void>;
  onError?: (message: string) => void;
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const activeStreamsRef = useRef<MediaStream[]>([]);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const secondsRef = useRef(0);
  const isPausedRef = useRef(false);
  const modeRef = useRef<BoardRecordMode>("video");
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const cleanupStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    for (const stream of activeStreamsRef.current) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
    }
    activeStreamsRef.current = [];
  }, []);

  useEffect(() => cleanupStreams, [cleanupStreams]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }
    isPausedRef.current = false;
    setIsPaused(false);
    setIsRecording(false);
  }, []);

  const pauseRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "recording" && typeof recorder.pause === "function") {
      recorder.pause();
      isPausedRef.current = true;
      setIsPaused(true);
    }
  }, []);

  const resumeRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state === "paused" && typeof recorder.resume === "function") {
      recorder.resume();
      isPausedRef.current = false;
      setIsPaused(false);
    }
  }, []);

  const startRecording = useCallback(
    async (canvas: HTMLCanvasElement | null, mode: BoardRecordMode = "video") => {
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        onError?.("Tarayıcınız canlı video/ses kaydını desteklemiyor.");
        return;
      }

      if (mode === "video" && (!canvas || typeof canvas.captureStream !== "function")) {
        onError?.("Tahta videosu kaydı başlatılamadı.");
        return;
      }

      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        activeStreamsRef.current = [micStream];

        let combinedStream: MediaStream;
        if (mode === "video" && canvas) {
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
          mode === "video"
            ? MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
              ? "video/webm;codecs=vp9,opus"
              : "video/webm"
            : MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
              ? "audio/webm;codecs=opus"
              : "audio/webm";

        const recorder = new MediaRecorder(combinedStream, { mimeType: preferredMime });
        chunksRef.current = [];
        secondsRef.current = 0;
        isPausedRef.current = false;
        modeRef.current = mode;
        setRecordSeconds(0);
        setIsPaused(false);

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          cleanupStreams();
          const finalMode = modeRef.current;
          const mimeType = finalMode === "video" ? "video/webm" : "audio/webm";
          const blob = new Blob(chunksRef.current, { type: mimeType });
          const durationSec = Math.max(1, secondsRef.current);
          void onCompleteRef.current({ blob, durationSec, mode: finalMode });
        };

        mediaRecorderRef.current = recorder;
        recorder.start(500);
        setIsRecording(true);

        const maxLimit = mode === "video" ? MAX_BOARD_VIDEO_SECONDS : MAX_BOARD_AUDIO_SECONDS;
        timerRef.current = setInterval(() => {
          if (isPausedRef.current) return;
          secondsRef.current += 1;
          setRecordSeconds(secondsRef.current);
          if (secondsRef.current >= maxLimit) {
            stopRecording();
          }
        }, 1000);
      } catch {
        cleanupStreams();
        onError?.("Mikrofon izni verilmedi veya cihaz bulunamadı.");
      }
    },
    [cleanupStreams, onError, stopRecording],
  );

  return {
    isRecording,
    isPaused,
    recordSeconds,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
  };
}
