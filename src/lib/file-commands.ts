// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconCards, IconClockX } from "@tabler/icons-react";
import { QUICK_ACTION_DEFINITIONS } from "./quick-actions";
import type { Icon } from "@tabler/icons-react";
import type {
  QuickRatingAction,
  QuickSimilaritySearchAction,
  QuickTagAction,
  QuickTagSearchAction,
  QuickTagsAction,
} from "./quick-actions";

export type FileSimpleCommandType =
  | "openInNewTab"
  | "download"
  | "openOriginal"
  | "openThumbnail"
  | "archive"
  | "trash"
  | "scratchpad"
  | "newReview"
  | "addToReview"
  | "hideFromView";
export type FileUtilityCommandType = "clearViews" | "clearViewtime";
export type FileCommandAction =
  | { type: FileSimpleCommandType }
  | QuickRatingAction
  | QuickTagAction
  | QuickTagsAction
  | QuickTagSearchAction
  | QuickSimilaritySearchAction;

export const FILE_COMMAND_DEFINITIONS = {
  ...QUICK_ACTION_DEFINITIONS,
  newReview: { label: "New review from here", icon: IconCards },
  addToReview: { label: "Add to review from here", icon: IconCards },
  clearViews: { label: "Clear API views", icon: IconClockX },
  clearViewtime: { label: "Clear API viewtime", icon: IconClockX },
} satisfies Record<
  FileCommandAction["type"] | FileUtilityCommandType,
  { label: string; icon: Icon }
>;
