// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconCards,
  IconCircleOff,
  IconClockX,
  IconEyeOff,
  IconFileDownload,
  IconFileText,
  IconGhost2,
  IconHeart,
  IconList,
  IconPhoto,
  IconTag,
  IconTrash,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: { label: "No action", icon: IconCircleOff },
  open: { label: "Open file", icon: IconPhoto },
  contextMenu: { label: "Open context menu", icon: IconList },
  ratings: { label: "Ratings", icon: IconHeart },
  rating: { label: "Rating action", icon: IconHeart },
  tag: { label: "Tag action", icon: IconTag },
  openInNewTab: { label: "Open in new tab", icon: IconFileText },
  download: { label: "Download", icon: IconFileDownload },
  openOriginal: { label: "Open original file", icon: IconPhoto },
  openThumbnail: { label: "Open thumbnail", icon: IconPhoto },
  archive: { label: "Archive / Unarchive", icon: IconArchive },
  trash: { label: "Trash / Undelete", icon: IconTrash },
  scratchpad: { label: "Add to scratchpad", icon: IconGhost2 },
  newReview: { label: "New review from here", icon: IconCards },
  addToReview: { label: "Add to review from here", icon: IconCards },
  hideFromView: { label: "Hide from view", icon: IconEyeOff },
  clearViews: { label: "Clear API views", icon: IconClockX },
  clearViewtime: { label: "Clear API viewtime", icon: IconClockX },
} satisfies Record<ThumbnailAction["type"], { label: string; icon: Icon }>;

export function isThumbnailActionType(
  value: unknown,
): value is ThumbnailAction["type"] {
  return (
    typeof value === "string" &&
    Object.hasOwn(THUMBNAIL_ACTION_DEFINITIONS, value)
  );
}

export function createThumbnailAction(
  type: ThumbnailAction["type"],
): ThumbnailAction {
  switch (type) {
    case "none":
      return { type };
    case "open":
      return { type };
    case "contextMenu":
    case "ratings":
      return { type };
    case "rating":
      return { type };
    case "tag":
      return { type };
    default:
      return { type };
  }
}
