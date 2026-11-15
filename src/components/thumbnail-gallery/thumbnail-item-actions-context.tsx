// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext, use } from "react";
import type { useFileRatingActions } from "@/hooks/use-file-rating-actions";
import type { useFileTagActions } from "@/hooks/use-file-tag-actions";
import type {
  ThumbnailItemActions,
  ThumbnailReviewActions,
  ThumbnailStatisticsActions,
} from "./use-thumbnail-item-actions";
import type { FileAction, FileActionsGroup } from "@/hooks/use-file-actions";
import type { FileManagementOperation } from "@/lib/file-management-operations";

export const ThumbnailItemActionsContext =
  createContext<ThumbnailItemActions | null>(null);

export interface ThumbnailActionRuntime {
  management?: Record<FileManagementOperation, FileAction>;
  opening?: Array<FileActionsGroup>;
  scratchpad?: Array<FileAction>;
  statistics?: ThumbnailStatisticsActions;
  review?: ThumbnailReviewActions;
  ratings?: ReturnType<typeof useFileRatingActions>;
  tags?: ReturnType<typeof useFileTagActions>;
}

export const ThumbnailActionRuntimeContext =
  createContext<ThumbnailActionRuntime>({});

export function useThumbnailRatingActions() {
  const runtime = use(ThumbnailActionRuntimeContext);
  if (!runtime.ratings)
    throw new Error("Thumbnail rating controls require their action runtime.");
  return runtime.ratings;
}

export const useOptionalThumbnailItemActions = () =>
  use(ThumbnailItemActionsContext);
