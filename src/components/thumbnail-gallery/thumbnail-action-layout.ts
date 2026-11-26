// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { QuickActionButton } from "@/lib/quick-actions";
import type { GalleryQuickActionsDisplayMode } from "@/stores/gallery-settings-store";

export const THUMBNAIL_ACTION_FOOTER_HEIGHT = 44;
const BUTTON_SIZE = THUMBNAIL_ACTION_FOOTER_HEIGHT;
const MAX_SLOTS = 5;

export const FILMSTRIP_DISPLAY_MODE_OVERRIDES: Partial<
  Record<GalleryQuickActionsDisplayMode, GalleryQuickActionsDisplayMode>
> = {
  "footer-below": "footer-below-combined",
  "hover-overlay-bottom": "hover-overlay-bottom-combined",
  "overlay-bottom": "overlay-bottom-combined",
};

export function getThumbnailActionFooterHeight(
  buttons: Array<QuickActionButton>,
  width: number,
  mode: GalleryQuickActionsDisplayMode,
  showFooter = true,
) {
  return buttons.length > 0 &&
    (mode === "footer-below-combined" ||
      (mode === "footer-below" && width >= BUTTON_SIZE) ||
      (mode === "footer-strip-combined" && showFooter))
    ? THUMBNAIL_ACTION_FOOTER_HEIGHT
    : 0;
}

export function getThumbnailActionLayout(
  buttons: Array<QuickActionButton>,
  width: number,
  mode: GalleryQuickActionsDisplayMode = "hover-overlay-bottom",
) {
  if (mode === "hidden") {
    return {
      visibleButtons: [],
      overflowButtons: [],
      showOverflow: false,
      isCombined: false,
    };
  }
  if (
    mode !== "footer-below" &&
    mode !== "hover-overlay-bottom" &&
    mode !== "overlay-bottom"
  ) {
    return {
      visibleButtons: [],
      overflowButtons: buttons,
      showOverflow: buttons.length > 0,
      isCombined: true,
    };
  }
  const slots = Math.min(
    MAX_SLOTS,
    Math.max(0, Math.floor(width / BUTTON_SIZE)),
  );
  const needsOverflow = buttons.length > slots;
  const visibleCount = needsOverflow ? Math.max(0, slots - 1) : buttons.length;

  return {
    visibleButtons: buttons.slice(0, visibleCount),
    overflowButtons: buttons.slice(visibleCount),
    showOverflow: needsOverflow && slots > 0,
    isCombined: false,
  };
}
