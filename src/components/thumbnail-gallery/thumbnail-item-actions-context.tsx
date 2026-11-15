// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext, use } from "react";
import type { ThumbnailItemActions } from "./use-thumbnail-item-actions";
import type {
  ThumbnailAction,
  ThumbnailCommandAction,
} from "@/stores/thumbnail-interaction-settings-store";

export const ThumbnailItemActionsContext =
  createContext<ThumbnailItemActions | null>(null);

export function isThumbnailCommand(
  action: ThumbnailAction,
): action is ThumbnailCommandAction {
  switch (action.type) {
    case "none":
    case "open":
    case "contextMenu":
    case "ratings":
      return false;
    case "openInNewTab":
    case "download":
    case "openOriginal":
    case "openThumbnail":
    case "archive":
    case "unarchive":
    case "trash":
    case "undelete":
    case "scratchpad":
    case "newReview":
    case "addToReview":
    case "hideFromView":
    case "clearViews":
    case "clearViewtime":
      return true;
    default:
      action satisfies never;
      throw new Error("Unhandled thumbnail action.");
  }
}

export const useOptionalThumbnailItemActions = () =>
  use(ThumbnailItemActionsContext);
