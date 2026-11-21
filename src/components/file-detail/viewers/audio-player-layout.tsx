// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { IconMusic } from "@tabler/icons-react";
import { useThumbnailUrl } from "@/hooks/use-url-with-api-key";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { cn } from "@/lib/utils";
import {
  useFillCanvasBackground,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import type { ReactNode } from "react";

export function AudioPlayerLayout({
  fileId,
  blurhash,
  controlsVisible,
  imageBackground: viewerBackground,
  fillCanvasBackground: viewerFill,
  children,
  stackControls = false,
}: {
  fileId: number;
  blurhash?: string;
  controlsVisible: boolean;
  imageBackground?: ImageBackground;
  fillCanvasBackground?: boolean;
  children: ReactNode;
  stackControls?: boolean;
}) {
  const thumbnail = useThumbnailUrl(fileId);
  const globalBackground = useImageBackground();
  const imageBackground = viewerBackground ?? globalBackground;
  const globalFill = useFillCanvasBackground();
  const fillCanvasBackground = viewerFill ?? globalFill;
  const averageColor = getAverageColorFromBlurhash(blurhash);
  const reducedMotion = useReducedMotion();
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const background =
    imageBackground === "average" && averageColor
      ? { backgroundColor: averageColor }
      : undefined;
  const backgroundClass =
    imageBackground === "checkerboard" || imageBackground === "solid"
      ? "bg-background"
      : undefined;

  return (
    <div
      data-audio-artwork-layout=""
      className={cn(
        "relative flex h-full w-full min-w-0 items-center justify-center",
        stackControls
          ? "media-lg:flex-row media-lg:gap-0 media-lg:p-4 sm:media-lg:p-6 flex-col gap-4"
          : "p-4 sm:p-6",
        fillCanvasBackground && backgroundClass,
      )}
      style={fillCanvasBackground ? background : undefined}
    >
      <div
        className={cn(
          "flex min-h-0 w-full items-center justify-center overflow-hidden",
          stackControls ? "media-lg:h-full flex-1" : "h-full",
          stackControls && "media-lg:p-0 sm:media-lg:p-0 p-4 sm:p-6",
        )}
      >
        <img
          data-audio-artwork=""
          src={thumbnail.url}
          alt={`Artwork for file ${fileId}`}
          draggable={false}
          className={cn(
            "block max-h-full max-w-full object-contain select-none",
            !fillCanvasBackground && backgroundClass,
            failedSource === thumbnail.url && "hidden",
          )}
          style={!fillCanvasBackground ? background : undefined}
          onLoad={thumbnail.onLoad}
          onError={() => {
            setFailedSource(thumbnail.url);
            thumbnail.onError();
          }}
        />
        {failedSource === thumbnail.url && (
          <div className="text-muted-foreground flex flex-col items-center gap-2">
            <IconMusic className="size-16" aria-hidden="true" />
            <span className="text-sm">Artwork unavailable</span>
          </div>
        )}
      </div>
      <div
        data-audio-controls=""
        aria-hidden={!controlsVisible}
        inert={!controlsVisible}
        className={cn(
          "z-20 flex justify-center overflow-visible",
          stackControls
            ? "media-lg:absolute media-lg:inset-x-4 media-lg:bottom-4 media-lg:w-auto sm:media-lg:inset-x-6 sm:media-lg:bottom-6 relative w-full shrink-0"
            : "absolute inset-x-4 bottom-4 sm:inset-x-6 sm:bottom-6",
        )}
      >
        <div
          className={cn(
            "w-full max-w-2xl",
            stackControls && "bg-media-background",
          )}
        >
          <motion.div
            initial={false}
            animate={{ opacity: controlsVisible ? 1 : 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.25, ease: "easeOut" }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
