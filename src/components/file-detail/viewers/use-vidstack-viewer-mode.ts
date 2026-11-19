// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { useMediaSwipe } from "./media-swipe-card";
import type { MediaPlayerInstance, MediaPlayerProps } from "@vidstack/react";

function reportFullscreenError(action: "enter" | "exit", error: unknown) {
  toast.error(`Could not ${action} fullscreen`, {
    description: error instanceof Error ? error.message : String(error),
  });
}

export function useVidstackViewerMode() {
  const { viewerMode, setViewerMode, fullscreenRootRef } = useMediaSwipe();
  const playerRef = useRef<Pick<MediaPlayerInstance, "dispatch"> | null>(null);
  const isTheater = viewerMode === "theater";
  const syncFullscreen = useCallback(() => {
    playerRef.current?.dispatch("fullscreen-change", {
      detail:
        fullscreenRootRef.current !== null &&
        document.fullscreenElement === fullscreenRootRef.current,
    });
  }, [fullscreenRootRef]);
  const setPlayer = useCallback(
    (player: Pick<MediaPlayerInstance, "dispatch"> | null) => {
      if (!player) return;
      playerRef.current = player;
      syncFullscreen();
      return () => {
        if (playerRef.current === player) playerRef.current = null;
      };
    },
    [syncFullscreen],
  );
  useEffect(() => {
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, [syncFullscreen]);

  const toggleTheater = useCallback(() => {
    if (
      fullscreenRootRef.current &&
      document.fullscreenElement === fullscreenRootRef.current
    ) {
      // Vidstack does not own the shared fullscreen host, so exit it directly.
      void document
        .exitFullscreen()
        .then(() => setViewerMode("theater"))
        .catch((error: unknown) => reportFullscreenError("exit", error));
    } else {
      setViewerMode((current) =>
        current === "theater" ? "inline" : "theater",
      );
    }
  }, [fullscreenRootRef, setViewerMode]);
  useEffect(() => {
    if (!isTheater) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setViewerMode("inline");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTheater, setViewerMode]);

  const onMediaEnterFullscreenRequest = useCallback<
    NonNullable<MediaPlayerProps["onMediaEnterFullscreenRequest"]>
  >(
    (target, event) => {
      if (target === "provider") return;
      if (!fullscreenRootRef.current?.requestFullscreen) return;
      event.preventDefault();
      void fullscreenRootRef.current
        .requestFullscreen()
        .catch((error: unknown) => reportFullscreenError("enter", error));
    },
    [fullscreenRootRef],
  );
  const onMediaExitFullscreenRequest = useCallback<
    NonNullable<MediaPlayerProps["onMediaExitFullscreenRequest"]>
  >(
    (_target, event) => {
      if (
        !document.fullscreenElement ||
        document.fullscreenElement !== fullscreenRootRef.current
      )
        return;
      event.preventDefault();
      void document
        .exitFullscreen()
        .catch((error: unknown) => reportFullscreenError("exit", error));
    },
    [fullscreenRootRef],
  );

  return {
    viewerMode,
    isTheater,
    toggleTheater,
    setPlayer,
    onMediaEnterFullscreenRequest,
    onMediaExitFullscreenRequest,
  };
}
