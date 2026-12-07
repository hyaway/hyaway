// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from "react";
import { Video, VideoPlayer } from "@videojs/react/video";
import { cn } from "@/lib/utils";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
} from "@/stores/file-viewer-settings-store";
import { viewerMinHeight } from "./style-constants";
import { VideoPlayerLayout } from "./video-player-layout";
import { VideoPoster } from "./video-poster";
import { useMediaLoop } from "./use-media-loop";
import { useMediaViewerMode } from "./use-media-viewer-mode";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";

interface VideoViewerProps {
  fileUrl: string;
  fileId: number;
  mime: string;
  width?: number;
  height?: number;
  blurhash?: string | null;
  onLoad: () => void;
  onError: () => void;
  children?: React.ReactNode;
  quickActions?: React.ReactNode | ((immersive: boolean) => React.ReactNode);
}

export function VideoViewer({
  fileUrl,
  fileId,
  mime,
  width,
  height,
  blurhash,
  onLoad,
  onError,
  children,
  quickActions,
}: VideoViewerProps) {
  const {
    onReady,
    swipe,
    videoZoomFill: zoomFill,
    setVideoZoomFill,
  } = useMediaSwipe();
  const {
    viewerMode,
    isTheater,
    toggleTheater,
    toggleFullscreen,
    canFullscreenBoundary,
  } = useMediaViewerMode();

  // Get settings from store - only use initial values on mount
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();

  // Capture initial values so settings changes don't affect mounted player
  const [initialSettings] = useState(() => ({
    autoPlay: mediaAutoPlay,
    muted: !mediaStartWithSound,
  }));
  const { loop, toggleLoop } = useMediaLoop(fileId);

  const toggleZoom = useCallback(() => {
    setVideoZoomFill((prev) => !prev);
  }, [setVideoZoomFill]);

  const getContainerClass = () => {
    if (viewerMode !== "inline") {
      return "fixed inset-0 z-50 bg-black/95";
    }
    return viewerMinHeight;
  };

  return (
    <div
      className={cn(
        "group relative flex items-center justify-center overflow-hidden",
        getContainerClass(),
        "[&:fullscreen]:h-dvh [&:fullscreen]:w-dvw",
      )}
      data-video-theater={isTheater || undefined}
    >
      <div className={cn("flex h-full w-full items-center justify-center")}>
        <MediaSwipeViewport>
          <MediaSwipeUnderCard />
          <MediaSwipeSurface className="flex items-center justify-center bg-black inset-ring-0">
            <VideoPlayer title={`🎞️${fileId}`}>
              <VideoPlayerLayout
                mime={mime}
                zoomFill={zoomFill}
                naturalWidth={width}
                naturalHeight={height}
                isTheater={isTheater}
                loop={loop}
                autoPlay={initialSettings.autoPlay}
                onLoopToggle={toggleLoop}
                onZoomToggle={toggleZoom}
                onTheaterToggle={() => void toggleTheater()}
                fullscreen={
                  canFullscreenBoundary
                    ? viewerMode === "fullscreen"
                    : undefined
                }
                onFullscreenToggle={
                  canFullscreenBoundary
                    ? () => void toggleFullscreen()
                    : undefined
                }
                quickActions={quickActions}
              >
                <Video
                  src={fileUrl}
                  playsInline
                  crossOrigin="anonymous"
                  preload="metadata"
                  onCanPlay={() => {
                    if (!swipe.isActiveCard(swipe.key)) return;
                    onReady();
                    onLoad();
                  }}
                  onError={(event) => {
                    if (!swipe.isActiveCard(swipe.key)) return;
                    swipe.cancel();
                    // MEDIA_ERR_NETWORK (2) or MEDIA_ERR_SRC_NOT_SUPPORTED (4) could be 419
                    const code = event.currentTarget.error?.code;
                    if (code === 2 || code === 4) {
                      onError();
                    }
                  }}
                  autoPlay={initialSettings.autoPlay}
                  muted={initialSettings.muted}
                  loop={loop}
                  style={{
                    width: zoomFill ? "100%" : width,
                    height: zoomFill ? "100%" : height,
                  }}
                  className={cn(
                    "absolute inset-0 m-auto",
                    zoomFill
                      ? "h-full! w-full! object-contain"
                      : "max-h-full! max-w-full! object-contain",
                  )}
                />
                <VideoPoster
                  fileUrl={fileUrl}
                  blurhash={blurhash}
                  width={width}
                  height={height}
                  zoomFill={zoomFill}
                />
                {children}
              </VideoPlayerLayout>
            </VideoPlayer>
          </MediaSwipeSurface>
        </MediaSwipeViewport>
      </div>
    </div>
  );
}
