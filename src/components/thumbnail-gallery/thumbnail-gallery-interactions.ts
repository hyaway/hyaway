// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export type ThumbnailGalleryCommand =
  | "focusLeft"
  | "focusRight"
  | "focusUp"
  | "focusDown"
  | "focusFirst"
  | "focusLast"
  | "focusPageUp"
  | "focusPageDown"
  | "openFocused"
  | "openContextMenu";

export interface ThumbnailGalleryKeyInput {
  key: string;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
}

const DEFAULT_KEY_BINDINGS: Readonly<Record<string, ThumbnailGalleryCommand>> =
  {
    ArrowLeft: "focusLeft",
    ArrowRight: "focusRight",
    ArrowUp: "focusUp",
    ArrowDown: "focusDown",
    Home: "focusFirst",
    End: "focusLast",
    PageUp: "focusPageUp",
    PageDown: "focusPageDown",
    Enter: "openFocused",
    ContextMenu: "openContextMenu",
  };

export function resolveThumbnailGalleryCommand({
  key,
  altKey = false,
  ctrlKey = false,
  metaKey = false,
  shiftKey = false,
}: ThumbnailGalleryKeyInput): ThumbnailGalleryCommand | null {
  if (altKey || ctrlKey || metaKey) return null;
  if (shiftKey) return key === "F10" ? "openContextMenu" : null;

  return DEFAULT_KEY_BINDINGS[key] ?? null;
}
