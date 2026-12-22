"use client";

import { useCallback, useRef } from "react";

import { type SmartBoardBridgeActions, SmartBoardClient } from "./smart-board-client";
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

  const handleRegisterActions = useCallback((actions: SmartBoardBridgeActions) => {
    boardActionsRef.current = actions;
  }, []);

  const getBoardActions = useCallback(() => boardActionsRef.current, []);

  return (
    <div className="space-y-4">
      <SmartBoardClient onRegisterActions={handleRegisterActions} />
      <SmartBoardQaStudio
        areas={areas}
        viewer={viewer}
        getBoardActions={getBoardActions}
        initialQuestionId={initialQuestionId}
      />
    </div>
  );
}
