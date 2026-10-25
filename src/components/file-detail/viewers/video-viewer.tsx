// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MediaPlayer,
  MediaProvider,
  Tooltip,
  useMediaPlayer,
  useMediaState,
} from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";
import { toast } from "sonner";
import { viewerFixedHeight } from "./style-constants";
import { VidstackZoomButton } from "./vidstack-zoom-button";
import { VideoPoster } from "./video-poster";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";
import type { MediaPlayerInstance, VideoMimeType } from "@vidstack/react";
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
}

// Vidstack control button for theater mode toggle
function TheaterButton({
  isTheater,
  onToggle,
}: {
  isTheater: boolean;
  onToggle: () => void;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          className="vds-button"
          onClick={onToggle}
          aria-label={isTheater ? "Exit theater mode" : "Theater mode"}
        >
          {isTheater ? (
            <IconArrowsMinimize className="size-6.5" />
          ) : (
            <IconArrowsMaximize className="size-6.5" />
          )}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Content className="vds-tooltip-content" placement="top">
        {isTheater ? "Exit theater" : "Theater"}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}

// Inner component that can access MediaPlayer context
function VideoPlayerInner({
  zoomFill,
  isTheater,
  onZoomToggle,
  onTheaterToggle,
  activeTheme,
}: {
  zoomFill: boolean;
  isTheater: boolean;
  onZoomToggle: () => void;
  onTheaterToggle: () => void;
  activeTheme: "light" | "dark" | "system";
}) {
  const player = useMediaPlayer();
  const isFullscreen = useMediaState("fullscreen");

  // Memoize slots to prevent re-renders
  const slots = useMemo(
    () => ({
      beforeFullscreenButton: (
        <>
          <VidstackZoomButton zoomFill={zoomFill} onToggle={onZoomToggle} />
          <TheaterButton
            isTheater={isTheater}
            onToggle={() => {
              // If in fullscreen, exit first then enter theater
              if (isFullscreen && player) {
                player.exitFullscreen().then(onTheaterToggle);
              } else {
                onTheaterToggle();
              }
            }}
          />
        </>
      ),
    }),
    [zoomFill, isTheater, onZoomToggle, onTheaterToggle, player, isFullscreen],
  );

  return (
    <DefaultVideoLayout
      icons={defaultLayoutIcons}
      colorScheme={activeTheme}
      slots={slots}
    />
  );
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
}: VideoViewerProps) {
  const { onReady, swipe } = useMediaSwipe();
  const activeTheme = useActiveTheme();

  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<MediaPlayerInstance | null>(null);
  const syncFullscreen = useCallback(() => {
    playerRef.current?.dispatch("fullscreen-change", {
      detail: document.fullscreenElement === containerRef.current,
    });
  }, []);
  useEffect(() => {
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreen);
  }, [syncFullscreen]);

  // Theater mode (null = normal view)
  const [isTheater, setIsTheater] = useState(false);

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

  const toggleTheater = useCallback(() => {
    setIsTheater((prev) => !prev);
  }, []);

  const toggleZoom = useCallback(() => {
    setZoomFill((prev) => !prev);
  }, []);

  // Escape key exits theater mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isTheater) {
        setIsTheater(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTheater]);

  const getContainerClass = () => {
    if (isTheater) {
      return "fixed inset-0 z-50 bg-black/95";
    }
    return viewerFixedHeight;
  };

  return (
    <div
      ref={containerRef}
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
              ref={(player) => {
                if (!player) return;
                playerRef.current = player;
                syncFullscreen();
                return () => {
                  if (playerRef.current === player) playerRef.current = null;
                };
              }}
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
              onMediaEnterFullscreenRequest={(target, event) => {
                if (target === "provider") return;
                if (!containerRef.current?.requestFullscreen) return;
                event.preventDefault();
                void containerRef.current
                  .requestFullscreen()
                  .catch((error: unknown) => {
                    toast.error("Could not enter fullscreen", {
                      description:
                        error instanceof Error ? error.message : String(error),
                    });
                  });
              }}
              onMediaExitFullscreenRequest={(_target, event) => {
                if (document.fullscreenElement !== containerRef.current) return;
                event.preventDefault();
                void document.exitFullscreen().catch((error: unknown) => {
                  toast.error("Could not exit fullscreen", {
                    description:
                      error instanceof Error ? error.message : String(error),
                  });
                });
              }}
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
              <VideoPlayerInner
                zoomFill={zoomFill}
                isTheater={isTheater}
                onZoomToggle={toggleZoom}
                onTheaterToggle={toggleTheater}
                activeTheme={activeTheme}
              />
              {children}
            </MediaPlayer>
          </MediaSwipeSurface>
        </MediaSwipeViewport>
      </div>
    </div>
  );
}
