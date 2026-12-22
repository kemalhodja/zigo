"use client";

import { useCallback, useRef, useState } from "react";

import {
  type ActiveSolveQuestionInfo,
  type SmartBoardBridgeActions,
  SmartBoardClient,
} from "./smart-board-client";
import {
  type BoardAreaOption,
  type BoardViewerInfo,
  SmartBoardQaStudio,
} from "./smart-board-qa-studio";

export function SmartBoardWorkspace({
  areas,
  viewer,
  initialQuestionId = null,
}: {
  areas: BoardAreaOption[];
  viewer: BoardViewerInfo | null;
  initialQuestionId?: string | null;
}) {
  const boardActionsRef = useRef<SmartBoardBridgeActions | null>(null);
  const [activeSolveQuestion, setActiveSolveQuestion] =
    useState<ActiveSolveQuestionInfo | null>(null);
  const [autoSubmittingSolution, setAutoSubmittingSolution] = useState(false);
  const [workspaceNotice, setWorkspaceNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const handleRegisterActions = useCallback((actions: SmartBoardBridgeActions) => {
    boardActionsRef.current = actions;
  }, []);

  const getBoardActions = useCallback(() => boardActionsRef.current, []);

  const handleAutoSubmitVideoSolution = useCallback(
    async (blob: Blob, durationSec: number) => {
      if (!activeSolveQuestion) return;
      setAutoSubmittingSolution(true);
      setWorkspaceNotice(null);
      try {
        const file = new File([blob], `tahta-cozum-${Date.now()}.webm`, {
          type: blob.type || "video/webm",
        });
        const fd = new FormData();
        fd.append("file", file);

        const upRes = await fetch("/api/board/upload", { method: "POST", body: fd });
        const upData = (await upRes.json().catch(() => ({}))) as {
          data?: { mediaUrl?: string };
          error?: string;
        };
        if (!upRes.ok || !upData.data?.mediaUrl) {
          throw new Error(upData.error || "Video kaydı yüklenemedi.");
        }

        const ansRes = await fetch("/api/answers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: activeSolveQuestion.id,
            content: "Akıllı Tahta'da videolu ve sesli olarak çözüldü.",
            videoUrl: upData.data.mediaUrl,
            audioUrl: null,
            mediaDurationSec: Math.max(1, durationSec),
          }),
        });
        const ansData = (await ansRes.json().catch(() => ({}))) as { error?: string };
        if (!ansRes.ok) {
          throw new Error(ansData.error || "Çözüm öğrenciye gönderilemedi.");
        }

        setWorkspaceNotice({
          type: "ok",
          text: `"${activeSolveQuestion.title}" için videolu ve sesli çözüm öğrenciye otomatik olarak gönderildi!`,
        });
        setActiveSolveQuestion(null);
        setRefreshTick((t) => t + 1);
      } catch (err) {
        setWorkspaceNotice({
          type: "err",
          text:
            err instanceof Error
              ? err.message
              : "Video kaydı gönderilirken bir hata oluştu.",
        });
      } finally {
        setAutoSubmittingSolution(false);
      }
    },
    [activeSolveQuestion],
  );

  return (
    <div className="space-y-4">
      {workspaceNotice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-bold ${
            workspaceNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          {workspaceNotice.text}
        </div>
      )}

      <SmartBoardClient
        onRegisterActions={handleRegisterActions}
        activeSolveQuestion={activeSolveQuestion}
        onAutoSubmitVideoSolution={handleAutoSubmitVideoSolution}
        autoSubmittingSolution={autoSubmittingSolution}
      />

      <SmartBoardQaStudio
        areas={areas}
        viewer={viewer}
        getBoardActions={getBoardActions}
        initialQuestionId={initialQuestionId}
        onSelectSolveQuestion={(q) => {
          setWorkspaceNotice(null);
          setActiveSolveQuestion(q);
        }}
        refreshTrigger={refreshTick}
      />
    </div>
  );
}
