// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import { ContextMenuContent } from "@/components/ui-primitives/context-menu";

export function ThumbnailGalleryRatingsMenu({
  item,
  anchor,
}: {
  item: ThumbnailItemActionData;
  anchor?: Element;
}) {
  return (
    <ContextMenuContent
      anchor={anchor}
      className="bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
    >
      <ThumbnailGalleryRatingsMenuContent item={item} />
    </ContextMenuContent>
  );
}
