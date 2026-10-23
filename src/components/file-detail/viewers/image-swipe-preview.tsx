// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { motion } from "motion/react";
import type { MotionValue } from "motion/react";
import type { ImageSwipeTarget } from "./use-image-swipe";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import {
  RenderFormat,
  useFullFileIdUrl,
  useRenderFileIdUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
import { isImageProjectFile } from "@/lib/mime-utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { cn } from "@/lib/utils";

export function ImageSwipePreview({
  target,
  x,
  imageBackground,
  fillCanvasBackground,
}: {
  target: ImageSwipeTarget;
  x: MotionValue<number>;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
}) {
  const full = useFullFileIdUrl(target.fileId);
  const rendered = useRenderFileIdUrl(target.fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: 95,
    width: target.metadata?.width,
    height: target.metadata?.height,
  });
  const thumbnail = useThumbnailUrl(target.fileId);
  const metadata = target.metadata;
  const media =
    metadata && isImageProjectFile(metadata.mime)
      ? rendered
      : metadata?.mime.startsWith("image/")
        ? full
        : thumbnail;
  const [failed, setFailed] = useState(false);
  const averageColor = getAverageColorFromBlurhash(
    metadata?.blurhash ?? undefined,
  );
  const background =
    imageBackground === "average" && averageColor
      ? { backgroundColor: averageColor }
      : undefined;
  const backgroundClass =
    imageBackground === "checkerboard"
      ? "bg-(image:--checkerboard-bg) bg-size-[20px_20px]"
      : imageBackground === "solid"
        ? "bg-background"
        : undefined;

  return (
    <motion.div
      aria-hidden="true"
      data-swipe-preview={target.fileId}
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden",
        fillCanvasBackground && backgroundClass,
      )}
      style={{ x, ...(fillCanvasBackground ? background : undefined) }}
    >
      <img
        src={media.url}
        alt=""
        draggable={false}
        className={cn(
          "block max-h-full max-w-full object-contain select-none",
          !fillCanvasBackground && backgroundClass,
          failed && "invisible",
        )}
        style={!fillCanvasBackground ? background : undefined}
        onLoad={() => {
          setFailed(false);
          media.onLoad();
        }}
        onError={() => {
          setFailed(true);
          media.onError();
        }}
      />
      {failed && (
        <span className="text-muted-foreground absolute text-sm">
          Preview unavailable
        </span>
      )}
    </motion.div>
  );
}
