// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createCn } from "cn/config";
import type { ClassValue } from "cn";

export type ClassName<TState> = ClassValue | ((state: TState) => ClassValue);

export function resolveClassName<TState>(
  className: ClassName<TState>,
  state: TState,
): ClassValue {
  return typeof className === "function" ? className(state) : className;
}

/** Theme groups keep media font sizes distinct from media colors when merging classes. */
export const mediaTheme = {
  blur: ["media-hidden", "media-hidden-popup"],
  color: [
    "media-accent",
    "media-background",
    "media-border",
    "media-controls",
    "media-controls-foreground",
    "media-foreground",
    "media-live",
    "media-muted",
    "media-muted-foreground",
    "media-popover",
    "media-popover-foreground",
    "media-primary",
    "media-primary-foreground",
    "media-ring",
    "media-backdrop",
  ],
  container: [
    "media-5xs",
    "media-4xs",
    "media-3xs",
    "media-2xs",
    "media-xs",
    "media-360",
    "media-sm",
    "media-md",
    "media-lg",
    "media-xl",
    "media-2xl",
    "media-dialog",
  ],
  "drop-shadow": ["media-icon"],
  radius: [
    "media-control",
    "media-controls",
    "media-dialog",
    "media-menu-item",
    "media-pill",
    "media-player",
    "media-popup",
  ],
  shadow: ["media-hairline", "media-separator", "media-thumb", "media-tooltip"],
  spacing: [
    "media-icon-sm",
    "media-icon",
    "media-icon-lg",
    "media-icon-xl",
    "media-control",
    "media-dialog-width",
    "media-hidden-offset",
    "media-hidden-indicator-offset",
    "media-hidden-preview-offset",
    "media-hidden-seek-offset",
  ],
  text: ["media-xs", "media-sm", "media", "media-lg", "media-xl"],
  "text-shadow": ["media", "media-dialog"],
};

/** Merges Skin class names so `text-media` merges as a font size instead of replacing a `text-media-*` color. */
export const cn = createCn({ extend: { theme: mediaTheme } });
