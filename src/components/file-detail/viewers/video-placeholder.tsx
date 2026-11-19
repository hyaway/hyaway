// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { BlurhashCanvas } from "@/components/blurhash-canvas";
import { getContainedImageStyle } from "@/lib/optimize-image-settings";
import { cn } from "@/lib/utils";

export function VideoPlaceholder({
  blurhash,
  width,
  height,
  zoomFill,
  pulse = true,
}: {
  blurhash?: string | null;
  width?: number;
  height?: number;
  zoomFill: boolean;
  pulse?: boolean;
}) {
  const size =
    width && height
      ? zoomFill
        ? {
            width: `min(100cqw, ${(width / height) * 100}cqh)`,
            height: `min(100cqh, ${(height / width) * 100}cqw)`,
          }
        : getContainedImageStyle(width, height)
      : undefined;

  return (
    <div
      aria-hidden="true"
      data-video-placeholder=""
      className="@container-size pointer-events-none absolute inset-0 flex items-center justify-center bg-black"
    >
      {blurhash && size && (
        <div data-video-blurhash-frame="" style={size}>
          <BlurhashCanvas
            data-video-blurhash=""
            blurhash={blurhash}
            className={cn(
              "block size-full object-fill opacity-50 select-none",
              pulse && "motion-safe:animate-blurhash-pulse",
            )}
          />
        </div>
      )}
    </div>
  );
}
