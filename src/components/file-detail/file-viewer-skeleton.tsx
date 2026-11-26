// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Skeleton } from "@/components/ui-primitives/skeleton";
import { cn } from "@/lib/utils";
import { viewerFixedHeight } from "./viewers/style-constants";

export function FileViewerSkeleton({
  hasNavigation = false,
}: {
  hasNavigation?: boolean;
}) {
  return (
    <div className={cn("flex items-center justify-center", viewerFixedHeight)}>
      <div
        className={cn(
          "relative flex h-full w-full items-center justify-center overflow-hidden",
          hasNavigation &&
            "bg-background inset-ring-border rounded-lg shadow-lg inset-ring-1",
        )}
      >
        <Skeleton className="h-full w-full max-w-4xl rounded" />
      </div>
    </div>
  );
}
