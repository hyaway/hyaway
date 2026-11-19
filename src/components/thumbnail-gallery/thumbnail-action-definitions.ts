// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconBolt, IconCircleOff, IconList } from "@tabler/icons-react";
import { FILE_COMMAND_DEFINITIONS } from "@/lib/file-commands";
import { QUICK_ACTION_DEFINITIONS } from "@/lib/quick-actions";
import type { Icon } from "@tabler/icons-react";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { FileCommandAction } from "@/lib/file-commands";

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: { label: "No action", icon: IconCircleOff },
  ...QUICK_ACTION_DEFINITIONS,
  contextMenu: { label: "Open context menu", icon: IconList },
  quickActions: { label: "Open quick actions", icon: IconBolt },
  newReview: FILE_COMMAND_DEFINITIONS.newReview,
  addToReview: FILE_COMMAND_DEFINITIONS.addToReview,
} satisfies Record<
  ThumbnailAction["type"] | FileCommandAction["type"],
  { label: string; icon: Icon }
>;
