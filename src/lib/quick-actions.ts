// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconEyeOff,
  IconFile,
  IconFileDescription,
  IconFileDownload,
  IconFileTextShare,
  IconGhost2,
  IconHeart,
  IconHeartBolt,
  IconListSearch,
  IconPhoto,
  IconPhotoSearch,
  IconTagBolt,
  IconTags,
  IconTrash,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type { RatingOperationDraft } from "@/lib/file-rating-operations";
import type { TagOperationDraft } from "@/lib/file-tag-operations";

export type QuickRatingAction = {
  type: "rating";
  operation?: RatingOperationDraft;
};
export type QuickRatingMenuAction = {
  type: "ratingMenu";
  serviceKey?: string;
};
export type QuickTagAction = { type: "tag"; operation?: TagOperationDraft };
export type QuickTagsAction = { type: "showTags" };
export type QuickTagSearchAction = {
  type: "tagSearch";
  namespace?: string;
  combinator?: "and" | "or";
  openSearch?: boolean;
};
export type QuickSimilaritySearchAction = {
  type: "similarSearch";
  distance?: number;
};
export type QuickAction =
  | { type: "open" }
  | {
      type:
        | "openInNewTab"
        | "download"
        | "openOriginal"
        | "openThumbnail"
        | "archive"
        | "trash"
        | "scratchpad"
        | "hideFromView";
    }
  | QuickRatingAction
  | QuickRatingMenuAction
  | QuickTagsAction
  | QuickTagSearchAction
  | QuickSimilaritySearchAction
  | QuickTagAction;

export interface QuickActionButton {
  id: string;
  action: QuickAction;
}

export const QUICK_ACTION_DEFINITIONS = {
  open: { label: "Open details", icon: IconFileDescription },
  rating: { label: "Quick rate", icon: IconHeartBolt },
  ratingMenu: { label: "Pick rating", icon: IconHeart },
  tag: { label: "Quick tag", icon: IconTagBolt },
  showTags: { label: "Show file tags", icon: IconTags },
  tagSearch: { label: "Search by namespace", icon: IconListSearch },
  similarSearch: { label: "Find similar files", icon: IconPhotoSearch },
  openInNewTab: {
    label: "Open details in new tab",
    icon: IconFileTextShare,
  },
  download: { label: "Download", icon: IconFileDownload },
  openOriginal: { label: "Open original file", icon: IconFile },
  openThumbnail: { label: "Open thumbnail", icon: IconPhoto },
  archive: { label: "Archive / Unarchive", icon: IconArchive },
  trash: { label: "Trash / Undelete", icon: IconTrash },
  scratchpad: { label: "Add to scratchpad", icon: IconGhost2 },
  hideFromView: { label: "Hide from view", icon: IconEyeOff },
} satisfies Record<QuickAction["type"], { label: string; icon: Icon }>;

export function isQuickActionType(
  value: unknown,
): value is QuickAction["type"] {
  return (
    typeof value === "string" && Object.hasOwn(QUICK_ACTION_DEFINITIONS, value)
  );
}
