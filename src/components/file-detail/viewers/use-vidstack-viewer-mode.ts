// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef } from "react";
import { useMediaSwipe } from "./media-swipe-card";
import type { MediaPlayerInstance, MediaPlayerProps } from "@vidstack/react";

export function useVidstackViewerMode() {
  const {
    viewerMode,
    fullscreenRootRef,
    enterFullscreen,
    exitViewerMode,
    toggleTheater,
  } = useMediaSwipe();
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

  useEffect(() => {
    if (!isTheater) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") void exitViewerMode();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [exitViewerMode, isTheater]);

  const onMediaEnterFullscreenRequest = useCallback<
    NonNullable<MediaPlayerProps["onMediaEnterFullscreenRequest"]>
  >(
    (target, event) => {
      if (target === "provider") return;
      if (!fullscreenRootRef.current?.requestFullscreen) return;
      event.preventDefault();
      void enterFullscreen();
    },
    [enterFullscreen, fullscreenRootRef],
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
      void exitViewerMode();
    },
    [exitViewerMode, fullscreenRootRef],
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
