// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { usePlayer } from "@videojs/react/video";
import { GoogleCast } from "@videojs/react/extensions/google-cast";
import { VideoSkin } from "@/components/videojs/video/skin";
import { MediaZoomButton } from "./media-zoom-button";
import { MediaTheaterButton } from "./media-theater-button";
import { MediaFullscreenButton } from "./media-fullscreen-button";
import type { ReactNode } from "react";

export function VideoPlayerLayout({
  children,
  zoomFill,
  isTheater,
  onZoomToggle,
  onTheaterToggle,
  quickActions,
  noGestures,
  naturalWidth,
  naturalHeight,
  fullscreen,
  onFullscreenToggle,
  mime,
}: {
  children?: ReactNode;
  zoomFill: boolean;
  isTheater: boolean;
  onZoomToggle?: () => void;
  onTheaterToggle?: () => void;
  quickActions?: ReactNode | ((immersive: boolean) => ReactNode);
  noGestures?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
  fullscreen?: boolean;
  onFullscreenToggle?: () => void;
  mime?: string;
}) {
  const playerFullscreen = usePlayer((state) => state.isFullscreen);
  const isFullscreen = fullscreen ?? playerFullscreen;
  return (
    <VideoSkin
      className="h-full w-full [--media-controls-before-start:visible]"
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
        onZoomToggle && (
          <MediaZoomButton
            zoomFill={zoomFill}
            onToggle={onZoomToggle}
            naturalWidth={naturalWidth}
            naturalHeight={naturalHeight}
            menuItem
          />
        )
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
