// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useLayoutEffect } from "react";
import { cn } from "@/lib/utils";
import { viewerMinHeight } from "./style-constants";
import { useMediaViewerMode } from "./use-media-viewer-mode";
import { DeletedFileCardContent } from "./deleted-file-card-content";
import {
  MediaSwipeSurface,
  MediaSwipeUnderCard,
  MediaSwipeViewport,
  useMediaSwipe,
} from "./media-swipe-card";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

export function DeletedFileViewer({
  data,
  children,
}: {
  data: FileMetadata;
  children?: React.ReactNode;
}) {
  const { onReady, swipe, navigation } = useMediaSwipe();
  const { viewerMode } = useMediaViewerMode();

  useLayoutEffect(() => {
    if (swipe.isActiveCard(swipe.key)) onReady();
  }, [data.file_id, onReady, swipe.isActiveCard, swipe.key]);

  return (
    <div
      className={cn(
        "flex items-center justify-center",
        viewerMode === "inline"
          ? viewerMinHeight
          : "fixed inset-0 z-50 bg-black/95",
      )}
    >
      <MediaSwipeViewport>
        <MediaSwipeUnderCard />
        <MediaSwipeSurface
          className={cn(
            "flex items-center justify-center",
            !navigation && "rounded-sm border",
          )}
        >
          <DeletedFileCardContent blurhash={data.blurhash} />
          {children}
        </MediaSwipeSurface>
      </MediaSwipeViewport>
    </div>
  );
}
