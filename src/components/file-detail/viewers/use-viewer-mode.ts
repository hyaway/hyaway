// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

export type ViewerMode = "inline" | "theater" | "fullscreen";

export function supportsElementFullscreen() {
  return (
    typeof document.documentElement.requestFullscreen === "function" &&
    document.fullscreenEnabled !== false
  );
}

function reportFullscreenError(action: "enter" | "exit", error: unknown) {
  toast.error(`Could not ${action} fullscreen`, {
    description: error instanceof Error ? error.message : String(error),
  });
}

export function useViewerMode() {
  const [viewerMode, setViewerMode] = useState<ViewerMode>("inline");
  const fullscreenRootRef = useRef<HTMLDivElement>(null);
  const pendingExitMode = useRef<"inline" | "theater" | null>(null);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active =
        fullscreenRootRef.current !== null &&
        document.fullscreenElement === fullscreenRootRef.current;
      const exitMode = pendingExitMode.current ?? "inline";
      setViewerMode((current) =>
        active ? "fullscreen" : current === "fullscreen" ? exitMode : current,
      );
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const leaveFullscreen = useCallback(async (target: "inline" | "theater") => {
    if (
      fullscreenRootRef.current &&
      document.fullscreenElement === fullscreenRootRef.current
    ) {
      pendingExitMode.current = target;
      try {
        await document.exitFullscreen();
      } catch (error) {
        reportFullscreenError("exit", error);
        return false;
      } finally {
        pendingExitMode.current = null;
      }
    }
    setViewerMode(target);
    return true;
  }, []);

  const enterFullscreen = useCallback(async () => {
    const host = fullscreenRootRef.current;
    if (!host?.requestFullscreen) {
      toast.error("Fullscreen is not supported");
      return false;
    }
    try {
      if (document.fullscreenElement !== host) await host.requestFullscreen();
      setViewerMode("fullscreen");
      return true;
    } catch (error) {
      reportFullscreenError("enter", error);
      return false;
    }
  }, []);
  const exitViewerMode = useCallback(
    () => leaveFullscreen("inline"),
    [leaveFullscreen],
  );
  const toggleTheater = useCallback(
    () => leaveFullscreen(viewerMode === "theater" ? "inline" : "theater"),
    [leaveFullscreen, viewerMode],
  );
  const toggleFullscreen = useCallback(
    () => (viewerMode === "fullscreen" ? exitViewerMode() : enterFullscreen()),
    [enterFullscreen, exitViewerMode, viewerMode],
  );

  return {
    viewerMode,
    fullscreenRootRef,
    enterFullscreen,
    exitViewerMode,
    toggleTheater,
    toggleFullscreen,
  };
}
