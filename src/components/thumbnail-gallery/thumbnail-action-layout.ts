// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { ThumbnailActionButton } from "@/stores/thumbnail-interaction-settings-store";

const BUTTON_SIZE = 44;
const BUTTON_GAP = 4;
const ROW_INSET = 4;
export const MIN_THUMBNAIL_ACTION_WIDTH = BUTTON_SIZE + ROW_INSET * 2;

export function getThumbnailActionLayout(
  buttons: Array<ThumbnailActionButton>,
  width: number,
  display: "responsive" | "menu" = "responsive",
) {
  const assigned = buttons.filter(({ action }) => action.type !== "none");
  if (display === "menu") {
    return {
      visibleButtons: [],
      overflowButtons: assigned,
      showOverflow: assigned.length > 0,
    };
  }
  const slots = Math.max(
    0,
    Math.floor(
      (width - ROW_INSET * 2 + BUTTON_GAP) / (BUTTON_SIZE + BUTTON_GAP),
    ),
  );
  const needsOverflow = assigned.length > slots;
  const visibleCount = needsOverflow ? Math.max(0, slots - 1) : assigned.length;

  return {
    visibleButtons: assigned.slice(0, visibleCount),
    overflowButtons: assigned.slice(visibleCount),
    showOverflow: needsOverflow && slots > 0,
  };
}
