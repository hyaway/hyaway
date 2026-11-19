// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from "react";
import { MediaPlayer, MediaProvider } from "@vidstack/react";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import { viewerFixedHeight } from "./style-constants";
import { VidstackVideoLayout } from "./vidstack-video-layout";
import { VideoPoster } from "./video-poster";
import { useVidstackViewerMode } from "./use-vidstack-viewer-mode";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";
import type { VideoMimeType } from "@vidstack/react";
import { useActiveTheme } from "@/stores/theme-store";
import { cn } from "@/lib/utils";
import { getVideoPlayerMimeType } from "@/lib/mime-utils";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
  useVideoStartExpanded,
} from "@/stores/file-viewer-settings-store";

interface VideoViewerProps {
  fileUrl: string;
  fileId: number;
  mime: string;
  width?: number;
  height?: number;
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
  onLoad,
  onError,
  children,
  quickActions,
}: VideoViewerProps) {
  const { onReady, swipe } = useMediaSwipe();
  const {
    viewerMode,
    isTheater,
    toggleTheater,
    setPlayer,
    onMediaEnterFullscreenRequest,
    onMediaExitFullscreenRequest,
  } = useVidstackViewerMode();
  const activeTheme = useActiveTheme();

  // Get settings from store - only use initial values on mount
  const videoStartExpanded = useVideoStartExpanded();
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();

  // When enabled, upscale to use the available viewer area ("zoom")
  const [zoomFill, setZoomFill] = useState(() => videoStartExpanded);

  // Capture initial values so settings changes don't affect mounted player
  const [initialSettings] = useState(() => ({
    autoPlay: mediaAutoPlay,
    muted: !mediaStartWithSound,
  }));

  const toggleZoom = useCallback(() => {
    setZoomFill((prev) => !prev);
  }, []);

  const getContainerClass = () => {
    if (viewerMode !== "inline") {
      return "fixed inset-0 z-50 bg-black/95";
    }
    return viewerFixedHeight;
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
          <MediaSwipeUnderCard videoSizing={zoomFill ? "fill" : "natural"} />
          <MediaSwipeSurface className="flex items-center justify-center bg-black">
            <MediaPlayer
              ref={setPlayer}
              title={`🎞️${fileId}`}
              src={{
                src: fileUrl,
                type: getVideoPlayerMimeType(mime) as VideoMimeType,
              }}
              playsInline
              crossOrigin={true}
              onCanPlay={() => {
                if (!swipe.isActiveCard(swipe.key)) return;
                onReady();
                onLoad();
              }}
              onMediaEnterFullscreenRequest={onMediaEnterFullscreenRequest}
              onMediaExitFullscreenRequest={onMediaExitFullscreenRequest}
              onError={(error) => {
                if (!swipe.isActiveCard(swipe.key)) return;
                swipe.cancel();
                // MEDIA_ERR_NETWORK (2) or MEDIA_ERR_SRC_NOT_SUPPORTED (4) could be 419
                if (error.code === 2 || error.code === 4) {
                  onError();
                }
              }}
              autoPlay={initialSettings.autoPlay}
              muted={initialSettings.muted}
              className="h-full max-h-full w-full max-w-full"
            >
              <MediaProvider
                className="justify-center"
                mediaProps={{
                  style: {
                    width: zoomFill ? "100%" : width,
                    height: zoomFill ? "100%" : height,
                  },
                  className: cn(
                    zoomFill
                      ? "h-full! w-full! object-contain"
                      : "max-h-full! max-w-full! object-contain",
                  ),
                }}
              />
              <VideoPoster
                fileId={fileId}
                fileUrl={fileUrl}
                width={width}
                height={height}
                zoomFill={zoomFill}
              />
              <VidstackVideoLayout
                zoomFill={zoomFill}
                isTheater={isTheater}
                onZoomToggle={toggleZoom}
                onTheaterToggle={toggleTheater}
                activeTheme={activeTheme}
                quickActions={quickActions}
              />
              {children}
            </MediaPlayer>
          </MediaSwipeSurface>
        </MediaSwipeViewport>
      </div>
    </div>
  );
}
