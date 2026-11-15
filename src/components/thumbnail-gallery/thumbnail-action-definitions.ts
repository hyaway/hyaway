// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconCircleOff, IconList, IconPhoto } from "@tabler/icons-react";
import type { Icon } from "@tabler/icons-react";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";

export const THUMBNAIL_ACTION_DEFINITIONS = {
  none: { label: "No action", buttonLabel: "No action", icon: IconCircleOff },
  open: { label: "Open file", buttonLabel: "Open file", icon: IconPhoto },
  contextMenu: {
    label: "Open context menu",
    buttonLabel: "Open context menu",
    icon: IconList,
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
