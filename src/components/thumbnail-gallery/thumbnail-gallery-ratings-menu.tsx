// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import { ContextMenuContent } from "@/components/ui-primitives/context-menu";

export function ThumbnailGalleryRatingsMenu({
  fileId,
  anchor,
}: {
  fileId: number;
  anchor?: Element;
}) {
  return (
    <ContextMenuContent
      anchor={anchor}
      className="bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
    >
      <ThumbnailGalleryRatingsMenuContent fileId={fileId} />
    </ContextMenuContent>
  );
}
