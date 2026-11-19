// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { isVideoProvider, useMediaProvider } from "@vidstack/react";
import { cn } from "@/lib/utils";
import { useVideoFirstFrame } from "./use-video-first-frame";
import { VideoPlaceholder } from "./video-placeholder";

export function VideoPoster({
  fileUrl,
  blurhash,
  width,
  height,
  zoomFill,
}: {
  fileUrl: string;
  blurhash?: string | null;
  width?: number;
  height?: number;
  zoomFill: boolean;
}) {
  const provider = useMediaProvider();
  const video = isVideoProvider(provider) ? provider.video : null;
  const presented = useVideoFirstFrame(video, fileUrl);

  return (
    <div
      aria-hidden="true"
      data-video-poster=""
      data-first-frame={presented || undefined}
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center bg-black",
        presented
          ? "opacity-0 transition-opacity duration-200 motion-reduce:transition-none"
          : "opacity-100 transition-none",
      )}
    >
      <VideoPlaceholder
        blurhash={blurhash}
        width={width}
        height={height}
        zoomFill={zoomFill}
        pulse={!presented}
      />
    </div>
  );
}
