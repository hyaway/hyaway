// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useRef, useState } from "react";
import { motion } from "motion/react";
import type { CSSProperties } from "react";
import type { MotionValue } from "motion/react";
import type { ImageSwipeTarget } from "./use-image-swipe";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import { useVideoStartExpanded } from "@/stores/file-viewer-settings-store";
import {
  useImagePreviewUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
import { isImageProjectFile } from "@/lib/mime-utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import { RatingsOverlay } from "@/components/file-detail/ratings-overlay";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";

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
  videoSizing,
  kind = "neighbor",
}: {
  target: ImageSwipeTarget;
  scale: MotionValue<number>;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
  videoSizing?: "natural" | "fill";
  kind?: "neighbor" | "active";
}) {
  const { data: fetchedMetadata, isError } = useGetSingleFileMetadata(
    target.fileId,
  );
  const metadata = fetchedMetadata ?? target.metadata;
  const imageMedia = useImagePreviewUrl(target.fileId, metadata);
  const thumbnail = useThumbnailUrl(target.fileId);
  const isVideo = metadata?.mime.startsWith("video/") ?? false;
  const isAudio = metadata?.mime.startsWith("audio/") ?? false;
  const isImage = !isVideo && !isAudio;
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
  const [failedThumbnailSource, setFailedThumbnailSource] = useState<
    string | null
  >(null);
  const hasFullImage = isImage && media.url !== thumbnail.url;
  const waitingForFullImage = hasFullImage && readySource !== media.url;
  const unavailable = failedSource === media.url || (!metadata && isError);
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
  const imageSize =
    isImage && metadata?.width && metadata.height
      ? {
          width: `min(${metadata.width}px, 100cqw, ${(metadata.width / metadata.height) * 100}cqh)`,
          height: `min(${metadata.height}px, 100cqh, ${(metadata.height / metadata.width) * 100}cqw)`,
        }
      : undefined;

  return (
    <motion.div
      aria-hidden="true"
      data-swipe-preview={kind === "neighbor" ? target.fileId : undefined}
      data-swipe-active-preview={kind === "active" ? target.fileId : undefined}
      className={cn(
        "pointer-events-none absolute inset-0 isolate z-0 flex items-center justify-center overflow-hidden",
        isVideo ? "bg-black" : isAudio && "bg-background",
        isAudio && fillCanvasBackground && backgroundClass,
        imageSize && "@container-size",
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
      <img
        key={media.url}
        ref={(image) => {
          imageRef.current = image;
          if (image?.complete && image.naturalWidth > 0) handleLoad(image);
        }}
        src={media.url}
        alt=""
        draggable={false}
        width={isVideo || imageSize ? metadata?.width : undefined}
        height={isVideo || imageSize ? metadata?.height : undefined}
        className={cn(
          "block max-h-full max-w-full object-contain select-none",
          hasFullImage && "relative z-10",
          !isVideo &&
            !fillCanvasBackground &&
            !waitingForFullImage &&
            backgroundClass,
          unavailable && "invisible",
        )}
        style={
          !metadata
            ? { width: "100%", height: "100%" }
            : isVideo
              ? {
                  width: fillVideo ? "100%" : metadata.width,
                  height: fillVideo ? "100%" : metadata.height,
                }
              : {
                  ...(!fillCanvasBackground && !waitingForFullImage
                    ? background
                    : undefined),
                  ...imageSize,
                }
        }
        onLoad={(event) => handleLoad(event.currentTarget)}
        onError={(event) => {
          if (imageRef.current !== event.currentTarget) return;
          decodingRef.current = null;
          setFailedSource(media.url);
          media.onError();
        }}
      />
      {waitingForFullImage && (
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
          {failedThumbnailSource !== thumbnail.url && (
            <img
              key={thumbnail.url}
              data-swipe-thumbnail=""
              src={thumbnail.url}
              alt=""
              draggable={false}
              className="block size-full object-contain select-none"
              onLoad={thumbnail.onLoad}
              onError={() => {
                setFailedThumbnailSource(thumbnail.url);
                thumbnail.onError();
              }}
            />
          )}
        </div>
      )}
      {unavailable && (
        <span className="text-muted-foreground absolute text-sm">
          Preview unavailable
        </span>
      )}
      {metadata && (
        <div className="pointer-events-none absolute top-2 right-2 z-20 sm:top-3 sm:right-3">
          <RatingsOverlay item={metadata} size="lg" />
        </div>
      )}
    </motion.div>
  );
}
