// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { Audio } from "@videojs/react/audio";
import { AudioPlayer } from "@/components/videojs/audio/player";
import { cn } from "@/lib/utils";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
} from "@/stores/file-viewer-settings-store";
import { viewerMinHeight } from "./style-constants";
import { AudioViewerLayout } from "./audio-viewer-layout";
import { useMediaLoop } from "./use-media-loop";
import { useMediaViewerMode } from "./use-media-viewer-mode";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";

interface AudioViewerProps {
  fileUrl: string;
  fileId: number;
  mime: string;
  blurhash?: string;
  onLoad: () => void;
  onError: () => void;
  children?: React.ReactNode;
  quickActions?: React.ReactNode | ((immersive: boolean) => React.ReactNode);
}

export function AudioViewer({
  fileUrl,
  fileId,
  blurhash,
  onLoad,
  onError,
  children,
  quickActions,
}: AudioViewerProps) {
  const { onReady, swipe, imageBackground } = useMediaSwipe();
  const {
    viewerMode,
    isTheater,
    toggleTheater,
    toggleFullscreen,
    canFullscreenBoundary,
  } = useMediaViewerMode();
  const [controlsSource, setControlsSource] = useState<string | null>(null);
  const controlsVisible = controlsSource === fileUrl;

  // Get settings from store - only use initial values on mount
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();

  // Capture initial values so settings changes don't affect mounted player
  const [initialSettings] = useState(() => ({
    autoPlay: mediaAutoPlay,
    muted: !mediaStartWithSound,
  }));
  const { loop, toggleLoop } = useMediaLoop(fileId);

  return (
    <div
      className={cn(
        "flex items-center justify-center",
        viewerMode === "inline"
          ? viewerMinHeight
          : "fixed inset-0 z-50 bg-black/95",
      )}
    >
      <MediaSwipeViewport>
        <MediaSwipeUnderCard />
        <MediaSwipeSurface className="flex items-center justify-center">
          <AudioPlayer title={`🎵${fileId}`}>
            <AudioViewerLayout
              fileId={fileId}
              blurhash={blurhash}
              controlsVisible={controlsVisible}
              imageBackground={imageBackground}
              isTheater={isTheater}
              loop={loop}
              onLoopToggle={toggleLoop}
              onTheaterToggle={() => void toggleTheater()}
              fullscreen={
                canFullscreenBoundary ? viewerMode === "fullscreen" : undefined
              }
              onFullscreenToggle={
                canFullscreenBoundary
                  ? () => void toggleFullscreen()
                  : undefined
              }
              quickActions={quickActions}
            >
              <Audio
                src={fileUrl}
                crossOrigin="anonymous"
                preload="metadata"
                onCanPlay={() => {
                  if (!swipe.isActiveCard(swipe.key)) return;
                  setControlsSource(fileUrl);
                  onReady();
                  onLoad();
                }}
                onError={(event) => {
                  if (!swipe.isActiveCard(swipe.key)) return;
                  setControlsSource(fileUrl);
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
              />
              {children}
            </AudioViewerLayout>
          </AudioPlayer>
        </MediaSwipeSurface>
      </MediaSwipeViewport>
    </div>
  );
}
