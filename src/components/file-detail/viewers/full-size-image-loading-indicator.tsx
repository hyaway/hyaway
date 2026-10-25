// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { cn } from "@/lib/utils";

export function FullSizeImageLoadingIndicator({
  fixed = false,
}: {
  fixed?: boolean;
}) {
  return (
    <div
      role="status"
      aria-label="Loading full-size image"
      className={cn(
        "bg-primary/70 pointer-events-none inset-x-0 z-30 h-2 motion-safe:animate-pulse",
        fixed
          ? "short:bottom-(--footer-height-short) fixed bottom-(--footer-height) sm:bottom-(--footer-height-sm)"
          : "absolute bottom-0",
      )}
    />
  );
}
