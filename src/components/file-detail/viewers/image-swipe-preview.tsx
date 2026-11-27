// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useRef, useState } from "react";
import { motion } from "motion/react";
import { useVideoStartExpanded } from "@/stores/file-viewer-settings-store";
import {
  useImagePreviewUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
import { useDelayedBlurhashReveal } from "@/hooks/use-delayed-blurhash-reveal";
import { isImageProjectFile } from "@/lib/mime-utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import { getContainedImageStyle } from "@/lib/optimize-image-settings";
import { BlurhashCanvas } from "@/components/blurhash-canvas";
import { FileStateOverlay } from "@/components/file-detail/file-state-overlay";
import { RatingsOverlay } from "@/components/file-detail/ratings-overlay";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { viewerFixedHeight, viewerMinHeight } from "./style-constants";
import { VideoPlaceholder } from "./video-placeholder";
import { AudioViewerPreview } from "./audio-viewer-preview";
import { DeletedFileCardContent } from "./deleted-file-card-content";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import type { ImageSwipeTarget } from "./use-image-swipe";
import type { MotionValue } from "motion/react";
import type { CSSProperties } from "react";

export function ImageSwipeBackground({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      data-swipe-card-background=""
      className={cn(
        "bg-background pointer-events-none absolute inset-0 -z-10",
        className,
      )}
      style={style}
    />
  );
}

export function ImageSwipePreview({
  target,
  scale,
  imageBackground,
  fillCanvasBackground,
  imageSizing = "fit",
  videoSizing,
  kind = "neighbor",
}: {
  target: ImageSwipeTarget;
  scale: MotionValue<number>;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
  imageSizing?: "fit" | "expanded";
  videoSizing?: "natural" | "fill";
  kind?: "neighbor" | "active";
}) {
  const { data: fetchedMetadata, isError } = useGetSingleFileMetadata(
    target.fileId,
  );
  const metadata = fetchedMetadata ?? target.metadata;
  const imageMedia = useImagePreviewUrl(target.fileId, metadata);
  const thumbnail = useThumbnailUrl(target.fileId);
  const isDeleted = !!(metadata?.is_deleted && !metadata.is_trashed);
  const isVideo = !isDeleted && (metadata?.mime.startsWith("video/") ?? false);
  const isAudio = !isDeleted && (metadata?.mime.startsWith("audio/") ?? false);
  const isImage = !isDeleted && !isVideo && !isAudio;
  const expandedImage = isImage && imageSizing === "expanded";
  const inlinePlayback = !isImage && imageSizing === "expanded";
  const videoStartExpanded = useVideoStartExpanded();
  const fillVideo = videoSizing ? videoSizing === "fill" : videoStartExpanded;
  const media =
    metadata &&
    (metadata.mime.startsWith("image/") || isImageProjectFile(metadata.mime))
      ? imageMedia
      : thumbnail;
  const imageRef = useRef<HTMLImageElement | null>(null);
  const decodingRef = useRef<HTMLImageElement | null>(null);
  const [readySource, setReadySource] = useState<string | null>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const hasFullImage = isImage && !!metadata && media.url !== thumbnail.url;
  const waitingForFullImage = hasFullImage && readySource !== media.url;
  const unavailable = failedSource === media.url || (!metadata && isError);
  const blurhashReveal = useDelayedBlurhashReveal({
    timelineKey: `file-image:${target.fileId}:${media.url}`,
    active:
      hasFullImage &&
      (waitingForFullImage || unavailable) &&
      !!metadata.blurhash,
    immediate: unavailable,
    pulse: !unavailable,
  });
  const handleLoad = (image: HTMLImageElement) => {
    if (imageRef.current !== image || decodingRef.current === image) return;
    decodingRef.current = image;
    media.onLoad();
    const showImage = () => {
      if (imageRef.current !== image) return;
      setFailedSource(null);
      setReadySource(media.url);
    };
    if (hasFullImage && typeof image.decode === "function") {
      void image.decode().then(showImage, () => {
        if (imageRef.current !== image) return;
        decodingRef.current = null;
        setFailedSource(media.url);
        media.onError();
      });
    } else {
      showImage();
    }
  };
  const averageColor = getAverageColorFromBlurhash(
    metadata?.blurhash ?? undefined,
  );
  const background =
    imageBackground === "average" && averageColor
      ? { backgroundColor: averageColor }
      : undefined;
  const backgroundClass =
    imageBackground === "checkerboard"
      ? isAudio
        ? "bg-background"
        : "bg-(image:--checkerboard-bg) bg-size-[20px_20px]"
      : imageBackground === "solid"
        ? "bg-background"
        : undefined;
  const imageSize = isImage
    ? expandedImage && metadata?.width && metadata.height
      ? {
          width: `min(${metadata.width}px, 100%)`,
          height: "auto",
          aspectRatio: `${metadata.width} / ${metadata.height}`,
        }
      : getContainedImageStyle(metadata?.width, metadata?.height)
    : undefined;

  return (
    <motion.div
      aria-hidden="true"
      data-swipe-preview={kind === "neighbor" ? target.fileId : undefined}
      data-swipe-active-preview={kind === "active" ? target.fileId : undefined}
      className={cn(
        "pointer-events-none",
        expandedImage || inlinePlayback
          ? "absolute inset-x-0 top-0"
          : "absolute inset-0",
        "isolate z-0 flex items-center justify-center overflow-hidden",
        expandedImage && viewerMinHeight,
        inlinePlayback && viewerFixedHeight,
        isVideo ? "bg-black" : (isAudio || isDeleted) && "bg-background",
        isAudio && fillCanvasBackground && backgroundClass,
        imageSize && !expandedImage && "@container-size",
      )}
      style={{
        scale,
        ...(isAudio && fillCanvasBackground ? background : undefined),
      }}
    >
      {isImage && (
        <ImageSwipeBackground
          className={fillCanvasBackground ? backgroundClass : undefined}
          style={fillCanvasBackground ? background : undefined}
        />
      )}
      {metadata && isDeleted && (
        <DeletedFileCardContent blurhash={metadata.blurhash} />
      )}
      {isVideo && (
        <VideoPlaceholder
          blurhash={metadata?.blurhash}
          width={metadata?.width}
          height={metadata?.height}
          zoomFill={fillVideo}
        />
      )}
      {metadata && isAudio && (
        <AudioViewerPreview
          fileId={target.fileId}
          blurhash={metadata.blurhash ?? undefined}
          imageBackground={imageBackground}
          fillCanvasBackground={fillCanvasBackground}
        />
      )}
      {metadata && isImage && (
        <img
          key={media.url}
          ref={(image) => {
            imageRef.current = image;
            if (image?.complete && image.naturalWidth > 0) handleLoad(image);
          }}
          src={media.url}
          alt=""
          fetchPriority={kind === "active" ? "high" : "low"}
          draggable={false}
          width={imageSize ? metadata.width : undefined}
          height={imageSize ? metadata.height : undefined}
          className={cn(
            "block max-w-full object-contain select-none",
            !expandedImage && "max-h-full",
            hasFullImage && "relative z-10",
            !fillCanvasBackground && !waitingForFullImage && backgroundClass,
            unavailable && "invisible",
          )}
          style={{
            ...(!fillCanvasBackground && !waitingForFullImage
              ? background
              : undefined),
            ...imageSize,
          }}
          onLoad={(event) => handleLoad(event.currentTarget)}
          onError={(event) => {
            if (imageRef.current !== event.currentTarget) return;
            decodingRef.current = null;
            setFailedSource(media.url);
            media.onError();
          }}
        />
      )}
      {hasFullImage && (waitingForFullImage || unavailable) && (
        <div
          data-swipe-placeholder=""
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute top-1/2 left-1/2 z-0 -translate-x-1/2 -translate-y-1/2",
            !fillCanvasBackground && backgroundClass,
          )}
          style={{
            ...(!fillCanvasBackground ? background : undefined),
            ...(imageSize ?? { width: "100%", height: "100%" }),
          }}
        >
          {metadata.blurhash && blurhashReveal.visible && (
            <BlurhashCanvas
              data-swipe-blurhash=""
              blurhash={metadata.blurhash}
              style={blurhashReveal.style}
              className={cn(
                "block size-full object-fill select-none",
                blurhashReveal.className,
              )}
            />
          )}
        </div>
      )}
      {unavailable && (
        <span className="text-muted-foreground absolute z-20 text-sm">
          Preview unavailable
        </span>
      )}
      {metadata && (
        <>
          <FileStateOverlay data={metadata} />
          <div className="pointer-events-none absolute top-2 right-2 z-20 sm:top-3 sm:right-3">
            <RatingsOverlay item={metadata} size="lg" />
          </div>
        </>
      )}
    </motion.div>
  );
}
