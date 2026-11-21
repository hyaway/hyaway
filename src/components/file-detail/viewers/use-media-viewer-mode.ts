// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect } from "react";
import { isInOpenOverlay } from "@/lib/keyboard-utils";
import { useMediaSwipe } from "./media-swipe-card";

export function useMediaViewerMode() {
  const { viewerMode, exitViewerMode, toggleTheater, toggleFullscreen } =
    useMediaSwipe();
  const isTheater = viewerMode === "theater";
  const canFullscreenBoundary =
    typeof document.documentElement.requestFullscreen === "function" &&
    document.fullscreenEnabled !== false;
  useEffect(() => {
    if (!isTheater) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !isInOpenOverlay(event.target)
      )
        void exitViewerMode();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitViewerMode, isTheater]);
  return {
    viewerMode,
    isTheater,
    toggleTheater,
    toggleFullscreen,
    canFullscreenBoundary,
  };
}
