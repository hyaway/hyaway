// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useEffect, useRef, useState } from "react";
import { Video, VideoPlayer } from "@videojs/react/video";
import { Audio } from "@videojs/react/audio";
import { toast } from "sonner";
import { AudioPlayer } from "@/components/videojs/audio/player";
import { isImageProjectFile } from "@/lib/mime-utils";

import { FileStateBadge } from "@/components/file-detail/file-state-badge";
import { RatingsOverlay } from "@/components/file-detail/ratings-overlay";
import { Skeleton } from "@/components/ui-primitives/skeleton";
import {
  useLocalWatchHistoryTracker,
  useRemoteFileViewTimeTracker,
} from "@/hooks/use-watch-history-tracking";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { useFullFileIdUrl } from "@/hooks/use-url-with-api-key";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
  useVideoStartExpanded,
} from "@/stores/file-viewer-settings-store";
import { cn } from "@/lib/utils";
import { VideoPlayerLayout } from "@/components/file-detail/viewers/video-player-layout";
import {
  AudioViewerLayout,
  AudioViewerPreview,
} from "@/components/file-detail/viewers/audio-viewer-layout";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
  useReviewTrackWatchHistory,
} from "@/stores/review-settings-store";
import { ReviewQuickActions } from "./review-quick-actions";
import { ReviewImageViewer } from "./review-image-viewer";
import type { ComponentProps, Ref } from "react";

interface ReviewCardContentProps {
  fileId: number;
  /** Whether this card is the top (active) card in the deck */
  isTop?: boolean;
  isExiting?: boolean;
  contentRef?: Ref<HTMLDivElement>;
  fullscreen?: boolean;
  onFullscreenToggle?: () => Promise<boolean>;
  background?: ComponentProps<typeof ReviewImageViewer>["background"];
}

export const ReviewCardContent = memo(function ReviewCardContentMemo({
  fileId,
  isTop = false,
  isExiting = false,
  contentRef,
  background,
  fullscreen,
  onFullscreenToggle,
}: ReviewCardContentProps) {
  const { data: metadata, isPending } = useGetSingleFileMetadata(fileId);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);

  // Settings
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();
  const videoStartExpanded = useVideoStartExpanded();
  const [zoomFill, setZoomFill] = useState(() => videoStartExpanded);
  const trackWatchHistory = useReviewTrackWatchHistory();
  const immersiveMode = useReviewImmersiveMode();
  const { setImmersiveMode } = useReviewSettingsActions();

  // Media type detection
  // Image project files (PSD, Krita) should be rendered as images via the render endpoint
  const isImage =
    (metadata?.mime.startsWith("image/") ?? false) ||
    (metadata ? isImageProjectFile(metadata.mime) : false);

  // URL for video/audio (images handle their own URLs internally)
  const { url: mediaUrl, onLoad, onError } = useFullFileIdUrl(fileId);

  // Track file view — only for top card with valid fileId
  const shouldTrack = isTop && trackWatchHistory && fileId > 0;

  // Player refs for controlling playback when becoming top card
  const videoPlayerRef = useRef<HTMLVideoElement>(null);
  const audioPlayerRef = useRef<HTMLAudioElement>(null);

  // Play/pause when becoming/leaving top card
  useEffect(() => {
    if (!mediaAutoPlay) return;

    const player = videoPlayerRef.current ?? audioPlayerRef.current;
    if (!player) return;

    if (isTop && loaded) {
      void player.play().catch((playbackError: unknown) => {
        if (
          playbackError instanceof DOMException &&
          playbackError.name === "AbortError"
        )
          return;
        toast.error("Could not start playback", {
          description:
            playbackError instanceof Error
              ? playbackError.message
              : String(playbackError),
        });
      });
    } else {
      player.pause();
    }
  }, [isTop, loaded, mediaAutoPlay]);

  if (isPending) {
    return (
      <div
        ref={contentRef}
        data-review-content=""
        className="flex h-full w-full items-center justify-center"
      >
        <Skeleton className="h-full w-full" />
      </div>
    );
  }

  if (!metadata) {
    return (
      <div
        ref={contentRef}
        data-review-content=""
        className="text-muted-foreground flex h-full w-full items-center justify-center"
      >
        <p>File not found</p>
      </div>
    );
  }

  const isVideo = metadata.mime.startsWith("video/");
  const isAudio = metadata.mime.startsWith("audio/");

  const handleLoad = () => {
    setError(false);
    setLoaded(true);
    onLoad();
  };

  const handleError = () => {
    setError(true);
    onError();
  };

  return (
    <div
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden",
        isVideo && "bg-[oklch(0.145_0_0)]",
      )}
    >
      {/* Isolated trackers — re-renders here don't affect the card */}
      <ReviewCardTrackers fileId={fileId} shouldTrack={shouldTrack} />
      {isImage && (
        <ReviewImageViewer
          fileId={fileId}
          mime={metadata.mime}
          width={metadata.width}
          height={metadata.height}
          size={metadata.size}
          numFrames={metadata.num_frames}
          blurhash={metadata.blurhash ?? null}
          isTop={isTop}
          isExiting={isExiting}
          contentRef={contentRef}
          background={background}
          quickActions={
            isTop && !isExiting ? (
              <ReviewQuickActions data={metadata} />
            ) : undefined
          }
          onLoad={handleLoad}
          onError={handleError}
        />
      )}

      {!isImage && (
        <div
          ref={contentRef}
          data-review-content=""
          className="relative flex h-full w-full items-center justify-center"
        >
          {isVideo && isTop && (
            <VideoPlayer title={`🎞️${fileId}`}>
              <VideoPlayerLayout
                mime={metadata.mime}
                naturalWidth={metadata.width}
                naturalHeight={metadata.height}
                zoomFill={zoomFill}
                isTheater={immersiveMode}
                fullscreen={fullscreen}
                onFullscreenToggle={onFullscreenToggle}
                onZoomToggle={
                  isExiting ? undefined : () => setZoomFill((value) => !value)
                }
                onTheaterToggle={
                  isExiting
                    ? undefined
                    : async () => {
                        if (fullscreen && !(await onFullscreenToggle?.()))
                          return;
                        setImmersiveMode(!immersiveMode);
                      }
                }
                quickActions={
                  isExiting
                    ? undefined
                    : (immersive) => (
                        <ReviewQuickActions
                          data={metadata}
                          variant="player"
                          tagsPresentation={
                            immersive ? "mobile-sidebar" : "sidebar"
                          }
                        />
                      )
                }
                noGestures
              >
                <Video
                  ref={videoPlayerRef}
                  src={mediaUrl}
                  playsInline
                  crossOrigin="anonymous"
                  preload="metadata"
                  onCanPlay={handleLoad}
                  onError={(event) => {
                    const code = event.currentTarget.error?.code;
                    if (code === 2 || code === 4) handleError();
                  }}
                  draggable={false}
                  muted={!mediaStartWithSound}
                  loop
                  style={{
                    width: zoomFill ? "100%" : metadata.width,
                    height: zoomFill ? "100%" : metadata.height,
                  }}
                  className={cn(
                    "absolute inset-0 m-auto",
                    zoomFill
                      ? "h-full! w-full! object-contain"
                      : "max-h-full! max-w-full! object-contain",
                  )}
                />
              </VideoPlayerLayout>
            </VideoPlayer>
          )}

          {isAudio && isTop && (
            <AudioPlayer title={`🎵${fileId}`}>
              <AudioViewerLayout
                fileId={fileId}
                blurhash={metadata.blurhash ?? undefined}
                controlsVisible={loaded}
                imageBackground={background?.imageBackground}
                isTheater={immersiveMode}
                onTheaterToggle={
                  isExiting ? undefined : () => setImmersiveMode(!immersiveMode)
                }
                quickActions={
                  isExiting
                    ? undefined
                    : (immersive) => (
                        <ReviewQuickActions
                          data={metadata}
                          variant="player"
                          tagsPresentation={
                            immersive ? "mobile-sidebar" : "sidebar"
                          }
                        />
                      )
                }
              >
                <Audio
                  ref={audioPlayerRef}
                  src={mediaUrl}
                  crossOrigin="anonymous"
                  preload="metadata"
                  onCanPlay={handleLoad}
                  onError={(event) => {
                    const code = event.currentTarget.error?.code;
                    if (code === 2 || code === 4) handleError();
                  }}
                  draggable={false}
                  muted={!mediaStartWithSound}
                  loop
                />
              </AudioViewerLayout>
            </AudioPlayer>
          )}

          {isAudio && !isTop && (
            <AudioViewerPreview
              fileId={fileId}
              blurhash={metadata.blurhash ?? undefined}
              imageBackground={background?.imageBackground}
            />
          )}

          {!isVideo && !isAudio && (
            <div className="text-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2 p-4">
              <p className="text-lg font-medium">Unsupported file type</p>
              <p className="text-sm">{metadata.mime}</p>
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="text-destructive absolute inset-0 flex items-center justify-center bg-black/50"
        >
          <p>Failed to load media</p>
        </div>
      )}

      {/* File state badge overlay */}
      <div className="pointer-events-none absolute top-2 left-2 z-40 sm:top-3 sm:left-3">
        <FileStateBadge
          data={metadata}
          size="xs"
          className={
            !metadata.is_trashed && !metadata.is_deleted
              ? "bg-secondary/60"
              : undefined
          }
        />
      </div>

      {/* Ratings overlay */}
      <div className="pointer-events-none absolute top-2 right-2 z-40 sm:top-3 sm:right-3">
        <RatingsOverlay item={metadata} size="md" />
      </div>
    </div>
  );
});

/**
 * Isolates watch history tracking hooks so their store/query subscriptions
 * don't cause re-renders in the review card content.
 */
function ReviewCardTrackers({
  fileId,
  shouldTrack,
}: {
  fileId: number;
  shouldTrack: boolean;
}) {
  useLocalWatchHistoryTracker(fileId, shouldTrack);
  useRemoteFileViewTimeTracker(fileId, shouldTrack);
  return null;
}
