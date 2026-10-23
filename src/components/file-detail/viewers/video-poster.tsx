// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { isVideoProvider, useMediaProvider } from "@vidstack/react";
import { useVideoFirstFrame } from "./use-video-first-frame";
import { useThumbnailUrl } from "@/hooks/use-url-with-api-key";
import { cn } from "@/lib/utils";

export function VideoPoster({
  fileId,
  fileUrl,
  width,
  height,
  zoomFill,
}: {
  fileId: number;
  fileUrl: string;
  width?: number;
  height?: number;
  zoomFill: boolean;
}) {
  const provider = useMediaProvider();
  const video = isVideoProvider(provider) ? provider.video : null;
  const presented = useVideoFirstFrame(video, fileUrl);
  const thumbnail = useThumbnailUrl(fileId);
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <div
      aria-hidden="true"
      data-video-poster=""
      data-first-frame={presented || undefined}
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center bg-black",
        presented
          ? "opacity-0 transition-opacity duration-150 motion-reduce:transition-none"
          : "opacity-100 transition-none",
      )}
    >
      <img
        src={thumbnail.url}
        alt=""
        draggable={false}
        width={width}
        height={height}
        className={cn(
          "block max-h-full max-w-full object-contain select-none",
          failedSource === thumbnail.url && "invisible",
        )}
        style={{
          width: zoomFill ? "100%" : width,
          height: zoomFill ? "100%" : height,
        }}
        onLoad={thumbnail.onLoad}
        onError={() => {
          setFailedSource(thumbnail.url);
          thumbnail.onError();
        }}
      />
    </div>
  );
}
