// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import {
  FullscreenButton,
  MediaPlayer,
  MediaProvider,
  Tooltip,
} from "@vidstack/react";
import { IconMaximize, IconMinimize } from "@tabler/icons-react";
import {
  DefaultAudioLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/audio.css";
import { viewerFixedHeight } from "./style-constants";
import { AudioPlayerLayout } from "./audio-player-layout";
import { VidstackTheaterButton } from "./vidstack-theater-button";
import { useVidstackViewerMode } from "./use-vidstack-viewer-mode";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";
import type { AudioMimeType } from "@vidstack/react";
import { useActiveTheme } from "@/stores/theme-store";
import { cn } from "@/lib/utils";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
} from "@/stores/file-viewer-settings-store";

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
  mime,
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
    setPlayer,
    onMediaEnterFullscreenRequest,
    onMediaExitFullscreenRequest,
  } = useVidstackViewerMode();
  const isFullscreen = viewerMode === "fullscreen";
  const activeTheme = useActiveTheme();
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

  return (
    <div
      className={cn(
        "flex items-center justify-center",
        viewerMode === "inline"
          ? viewerFixedHeight
          : "fixed inset-0 z-50 bg-black/95",
      )}
    >
      <MediaSwipeViewport>
        <MediaSwipeUnderCard />
        <MediaSwipeSurface className="flex items-center justify-center">
          <MediaPlayer
            ref={setPlayer}
            title={`🎵${fileId}`}
            src={{ src: fileUrl, type: mime as AudioMimeType }}
            playsInline
            crossOrigin={true}
            onMediaEnterFullscreenRequest={onMediaEnterFullscreenRequest}
            onMediaExitFullscreenRequest={onMediaExitFullscreenRequest}
            onCanPlay={() => {
              if (!swipe.isActiveCard(swipe.key)) return;
              setControlsSource(fileUrl);
              onReady();
              onLoad();
            }}
            onError={(error) => {
              if (!swipe.isActiveCard(swipe.key)) return;
              setControlsSource(fileUrl);
              swipe.cancel();
              // MEDIA_ERR_NETWORK (2) or MEDIA_ERR_SRC_NOT_SUPPORTED (4) could be 419
              if (error.code === 2 || error.code === 4) {
                onError();
              }
            }}
            autoPlay={initialSettings.autoPlay}
            muted={initialSettings.muted}
            className="h-full w-full"
          >
            <MediaProvider />
            <AudioPlayerLayout
              fileId={fileId}
              blurhash={blurhash}
              controlsVisible={controlsVisible}
              imageBackground={imageBackground}
            >
              <DefaultAudioLayout
                icons={defaultLayoutIcons}
                colorScheme={activeTheme}
                slots={{
                  beforeSettingsMenu: (
                    <>
                      {typeof quickActions === "function"
                        ? quickActions(viewerMode !== "inline")
                        : quickActions}
                      <VidstackTheaterButton
                        isTheater={isTheater}
                        onToggle={toggleTheater}
                      />
                      <Tooltip.Root>
                        <Tooltip.Trigger asChild>
                          <FullscreenButton
                            className="vds-button"
                            aria-label={
                              isFullscreen
                                ? "Exit fullscreen"
                                : "Enter fullscreen"
                            }
                          >
                            {isFullscreen ? (
                              <IconMinimize className="size-6.5" />
                            ) : (
                              <IconMaximize className="size-6.5" />
                            )}
                          </FullscreenButton>
                        </Tooltip.Trigger>
                        <Tooltip.Content
                          className="vds-tooltip-content"
                          placement="top"
                        >
                          {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                        </Tooltip.Content>
                      </Tooltip.Root>
                    </>
                  ),
                }}
              />
            </AudioPlayerLayout>
            {children}
          </MediaPlayer>
        </MediaSwipeSurface>
      </MediaSwipeViewport>
    </div>
  );
}
