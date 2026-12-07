// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect } from "react";
import { usePlayer } from "@videojs/react/video";
import { GoogleCast } from "@videojs/react/extensions/google-cast";
import { VideoSkin } from "@/components/videojs/video/skin";
import { MediaZoomButton } from "./media-zoom-button";
import { MediaLoopMenuItem } from "./media-loop-button";
import { MediaTheaterButton } from "./media-theater-button";
import { MediaFullscreenButton } from "./media-fullscreen-button";
import type { ReactNode } from "react";

export function VideoPlayerLayout({
  children,
  zoomFill,
  isTheater,
  loop,
  onLoopToggle,
  onZoomToggle,
  onTheaterToggle,
  quickActions,
  noGestures,
  naturalWidth,
  naturalHeight,
  fullscreen,
  onFullscreenToggle,
  mime,
  autoPlay = false,
}: {
  children?: ReactNode;
  zoomFill: boolean;
  isTheater: boolean;
  loop: boolean;
  onLoopToggle?: () => void;
  onZoomToggle?: () => void;
  onTheaterToggle?: () => void;
  quickActions?: ReactNode | ((immersive: boolean) => ReactNode);
  noGestures?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
  fullscreen?: boolean;
  onFullscreenToggle?: () => void;
  mime?: string;
  autoPlay?: boolean;
}) {
  const playerFullscreen = usePlayer((state) => state.isFullscreen);
  const toggleControls = usePlayer((state) => state.toggleControls);
  const isFullscreen = fullscreen ?? playerFullscreen;

  useEffect(() => {
    if (autoPlay) {
      toggleControls(false);
    }
  }, [autoPlay, toggleControls]);

  return (
    <VideoSkin
      className={
        autoPlay
          ? "h-full w-full"
          : "h-full w-full [--media-controls-before-start:visible]"
      }
      noGestures={noGestures}
      onFullscreenToggle={onFullscreenToggle}
      quickActions={
        typeof quickActions === "function"
          ? quickActions(isTheater || isFullscreen)
          : quickActions
      }
      viewControls={
        <>
          {onTheaterToggle && (
            <MediaTheaterButton
              isTheater={isTheater}
              onToggle={onTheaterToggle}
            />
          )}
        </>
      }
      overflowControls={
        <>
          {onLoopToggle && (
            <MediaLoopMenuItem loop={loop} onToggle={onLoopToggle} />
          )}
          {onZoomToggle && (
            <MediaZoomButton
              zoomFill={zoomFill}
              onToggle={onZoomToggle}
              naturalWidth={naturalWidth}
              naturalHeight={naturalHeight}
              menuItem
            />
          )}
        </>
      }
      fullscreenButton={
        onFullscreenToggle && (
          <MediaFullscreenButton
            fullscreen={isFullscreen}
            onToggle={onFullscreenToggle}
            menuItem
          />
        )
      }
    >
      {children}
      <GoogleCast contentType={mime} />
    </VideoSkin>
  );
}
