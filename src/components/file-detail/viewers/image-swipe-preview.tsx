// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { motion } from "motion/react";
import type { MotionValue } from "motion/react";
import type { ImageSwipeTarget } from "./use-image-swipe";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import { useVideoStartExpanded } from "@/stores/file-viewer-settings-store";
import {
  RenderFormat,
  useFullFileIdUrl,
  useRenderFileIdUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
import { isImageProjectFile } from "@/lib/mime-utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import { RatingsOverlay } from "@/components/file-detail/ratings-overlay";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";

export function ImageSwipePreview({
  target,
  scale,
  imageBackground,
  fillCanvasBackground,
  videoSizing,
}: {
  target: ImageSwipeTarget;
  scale: MotionValue<number>;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
  videoSizing?: "natural" | "fill";
}) {
  const { data: fetchedMetadata, isError } = useGetSingleFileMetadata(
    target.fileId,
  );
  const metadata = fetchedMetadata ?? target.metadata;
  const full = useFullFileIdUrl(target.fileId);
  const rendered = useRenderFileIdUrl(target.fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: 95,
    width: metadata?.width,
    height: metadata?.height,
  });
  const thumbnail = useThumbnailUrl(target.fileId);
  const isVideo = metadata?.mime.startsWith("video/") ?? false;
  const isAudio = metadata?.mime.startsWith("audio/") ?? false;
  const videoStartExpanded = useVideoStartExpanded();
  const fillVideo = videoSizing ? videoSizing === "fill" : videoStartExpanded;
  const media =
    metadata && isImageProjectFile(metadata.mime)
      ? rendered
      : metadata?.mime.startsWith("image/")
        ? full
        : thumbnail;
  const [failed, setFailed] = useState(false);
  const unavailable = failed || (!metadata && isError);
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

  return (
    <div
      aria-hidden="true"
      data-swipe-backdrop={target.fileId}
      className="bg-background pointer-events-none absolute inset-0 z-0"
      style={
        background && !isVideo
          ? {
              backgroundColor: `color-mix(in oklab, var(--background) 90%, ${background.backgroundColor} 10%)`,
            }
          : undefined
      }
    >
      <motion.div
        data-swipe-preview={target.fileId}
        className={cn(
          "bg-background pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden",
          isVideo ? "bg-black" : fillCanvasBackground && backgroundClass,
        )}
        style={{
          scale,
          ...(!isVideo && fillCanvasBackground ? background : undefined),
        }}
      >
        <img
          src={media.url}
          alt=""
          draggable={false}
          width={isVideo ? metadata?.width : undefined}
          height={isVideo ? metadata?.height : undefined}
          className={cn(
            "block max-h-full max-w-full object-contain select-none",
            !isVideo && !fillCanvasBackground && backgroundClass,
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
                : !fillCanvasBackground
                  ? background
                  : undefined
          }
          onLoad={() => {
            setFailed(false);
            media.onLoad();
          }}
          onError={() => {
            setFailed(true);
            media.onError();
          }}
        />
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
    </div>
  );
}
