// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext, use } from "react";
import type { ThumbnailItemActions } from "./use-thumbnail-item-actions";
import type {
  ThumbnailAction,
  ThumbnailCommandType,
} from "@/stores/thumbnail-interaction-settings-store";

export const ThumbnailItemActionsContext =
  createContext<ThumbnailItemActions | null>(null);

export function isThumbnailCommand(
  action: ThumbnailAction,
): action is { type: ThumbnailCommandType } {
  return (
    action.type !== "none" &&
    action.type !== "open" &&
    action.type !== "contextMenu" &&
    action.type !== "ratings"
  );
}

export const useOptionalThumbnailItemActions = () =>
  use(ThumbnailItemActionsContext);
