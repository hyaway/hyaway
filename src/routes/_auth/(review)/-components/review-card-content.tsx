// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Suspense, lazy, memo, useEffect, useState } from "react";
import { isImageProjectFile } from "@/lib/mime-utils";

import { FileStateOverlay } from "@/components/file-detail/file-state-overlay";
import { RatingsOverlay } from "@/components/file-detail/ratings-overlay";
import { Skeleton } from "@/components/ui-primitives/skeleton";
import {
  useLocalWatchHistoryTracker,
  useRemoteFileViewTimeTracker,
} from "@/hooks/use-watch-history-tracking";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { useFullFileIdUrl } from "@/hooks/use-url-with-api-key";
import { useVideoStartExpanded } from "@/stores/file-viewer-settings-store";
import { cn } from "@/lib/utils";
import { AudioViewerPreview } from "@/components/file-detail/viewers/audio-viewer-preview";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
  useReviewTrackWatchHistory,
} from "@/stores/review-settings-store";
import { ReviewQuickActions } from "./review-quick-actions";
import { ReviewImageViewer } from "./review-image-viewer";
import type { ComponentProps, Ref } from "react";

const loadReviewMediaPlayer = () => import("./review-media-player");

const ReviewMediaPlayer = lazy(() =>
  loadReviewMediaPlayer().then((module) => ({
    default: module.ReviewMediaPlayer,
  })),
);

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

  const isVideo = metadata?.mime.startsWith("video/") ?? false;
  const isAudio = metadata?.mime.startsWith("audio/") ?? false;

  // Preload Video.js when the next card in the deck is video or audio
  useEffect(() => {
    if (!isTop && (isVideo || isAudio)) {
      void loadReviewMediaPlayer();
    }
  }, [isTop, isVideo, isAudio]);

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
          quickActions={<ReviewQuickActions data={metadata} />}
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
          {(isVideo || isAudio) && isTop && (
            <Suspense
              fallback={
                isAudio ? (
                  <AudioViewerPreview
                    fileId={fileId}
                    blurhash={metadata.blurhash ?? undefined}
                    imageBackground={background?.imageBackground}
                  />
                ) : (
                  <Skeleton className="h-full w-full" />
                )
              }
            >
              <ReviewMediaPlayer
                data={metadata}
                mediaUrl={mediaUrl}
                loaded={loaded}
                onLoad={handleLoad}
                onError={handleError}
                zoomFill={zoomFill}
                isExiting={isExiting}
                isTheater={immersiveMode}
                fullscreen={fullscreen}
                onFullscreenToggle={onFullscreenToggle}
                imageBackground={background?.imageBackground}
                onZoomToggle={
                  isExiting ? undefined : () => setZoomFill((value) => !value)
                }
                onTheaterToggle={
                  isExiting
                    ? undefined
                    : async () => {
                        if (
                          isVideo &&
                          fullscreen &&
                          !(await onFullscreenToggle?.())
                        )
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
              />
            </Suspense>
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

      <FileStateOverlay data={metadata} className="z-40" />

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
