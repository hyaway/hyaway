// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconArchiveOff,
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
  IconTrash,
  IconTrashOff,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: {
    label: "No action",
    buttonLabel: "No action",
    icon: IconCircleOff,
  },
  open: {
    label: "Open file",
    buttonLabel: "Open file",
    icon: IconPhoto,
  },
  contextMenu: {
    label: "Open context menu",
    buttonLabel: "Open context menu",
    icon: IconList,
  },
  ratings: { label: "Ratings", buttonLabel: "Ratings", icon: IconHeart },
  openInNewTab: {
    label: "Open in new tab",
    buttonLabel: "Open in new tab",
    icon: IconFileText,
  },
  download: {
    label: "Download",
    buttonLabel: "Download",
    icon: IconFileDownload,
  },
  openOriginal: {
    label: "Open original file",
    buttonLabel: "Open original file",
    icon: IconPhoto,
  },
  openThumbnail: {
    label: "Open thumbnail",
    buttonLabel: "Open thumbnail",
    icon: IconPhoto,
  },
  archive: { label: "Archive", buttonLabel: "Archive", icon: IconArchive },
  unarchive: {
    label: "Unarchive",
    buttonLabel: "Unarchive",
    icon: IconArchiveOff,
  },
  trash: { label: "Trash", buttonLabel: "Trash", icon: IconTrash },
  undelete: { label: "Undelete", buttonLabel: "Undelete", icon: IconTrashOff },
  scratchpad: {
    label: "Add to scratchpad",
    buttonLabel: "Add to scratchpad",
    icon: IconGhost2,
  },
  newReview: {
    label: "New review from here",
    buttonLabel: "New review from here",
    icon: IconCards,
  },
  addToReview: {
    label: "Add to review from here",
    buttonLabel: "Add to review from here",
    icon: IconCards,
  },
  hideFromView: {
    label: "Hide from view",
    buttonLabel: "Hide from view",
    icon: IconEyeOff,
  },
  clearViews: {
    label: "Clear API views",
    buttonLabel: "Clear API views",
    icon: IconClockX,
  },
  clearViewtime: {
    label: "Clear API viewtime",
    buttonLabel: "Clear API viewtime",
    icon: IconClockX,
  },
} satisfies Record<
  ThumbnailAction["type"],
  { label: string; buttonLabel: string; icon: Icon }
>;

export function isThumbnailActionType(
  value: unknown,
): value is ThumbnailAction["type"] {
  return (
    typeof value === "string" &&
    Object.hasOwn(THUMBNAIL_ACTION_DEFINITIONS, value)
  );
}
