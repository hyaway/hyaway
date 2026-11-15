// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext, use } from "react";
import type {
  ThumbnailItemActions,
  ThumbnailReviewActions,
  ThumbnailStatisticsActions,
} from "./use-thumbnail-item-actions";
import type { FileAction, FileActionsGroup } from "@/hooks/use-file-actions";
import type { FileManagementOperation } from "@/lib/file-management-operations";
import type {
  ThumbnailAction,
  ThumbnailCommandAction,
} from "@/stores/thumbnail-interaction-settings-store";

export const ThumbnailItemActionsContext =
  createContext<ThumbnailItemActions | null>(null);

export interface ThumbnailActionRuntime {
  management?: Record<FileManagementOperation, FileAction>;
  opening?: Array<FileActionsGroup>;
  scratchpad?: Array<FileAction>;
  statistics?: ThumbnailStatisticsActions;
  review?: ThumbnailReviewActions;
}

export const ThumbnailActionRuntimeContext =
  createContext<ThumbnailActionRuntime>({});

export type ThumbnailCommandFamily = keyof ThumbnailActionRuntime;

export function getThumbnailCommandFamily(
  action: ThumbnailCommandAction,
): ThumbnailCommandFamily {
  switch (action.type) {
    case "archive":
    case "unarchive":
    case "trash":
    case "undelete":
      return "management";
    case "openInNewTab":
    case "download":
    case "openOriginal":
    case "openThumbnail":
      return "opening";
    case "scratchpad":
      return "scratchpad";
    case "clearViews":
    case "clearViewtime":
      return "statistics";
    case "newReview":
    case "addToReview":
    case "hideFromView":
      return "review";
    default:
      action.type satisfies never;
      throw new Error("Unhandled thumbnail command family.");
  }
}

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
