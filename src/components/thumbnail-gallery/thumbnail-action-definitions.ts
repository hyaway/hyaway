// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconBolt,
  IconCards,
  IconCircleOff,
  IconClockX,
  IconList,
} from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type {
  ThumbnailAction,
  ThumbnailCommandType,
  ThumbnailUtilityCommandType,
} from "@/stores/thumbnail-interaction-settings-store";
import { QUICK_ACTION_DEFINITIONS } from "@/lib/quick-actions";

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: { label: "No action", icon: IconCircleOff },
  ...QUICK_ACTION_DEFINITIONS,
  contextMenu: { label: "Open context menu", icon: IconList },
  quickActions: { label: "Open quick actions", icon: IconBolt },
  newReview: { label: "New review from here", icon: IconCards },
  addToReview: { label: "Add to review from here", icon: IconCards },
} satisfies Record<
  ThumbnailAction["type"] | ThumbnailCommandType,
  { label: string; icon: Icon }
>;

export const THUMBNAIL_UTILITY_ACTION_DEFINITIONS = {
  clearViews: { label: "Clear API views", icon: IconClockX },
  clearViewtime: { label: "Clear API viewtime", icon: IconClockX },
} satisfies Record<ThumbnailUtilityCommandType, { label: string; icon: Icon }>;
