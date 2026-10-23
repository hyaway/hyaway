// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext, useContext, useMemo } from "react";
import type { ThumbnailGalleryModel } from "./use-thumbnail-gallery-model";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { WatchHistoryEntry } from "@/stores/watch-history-store";

/**
 * Display mode for the thumbnail info slot.
 * - `filesize`: Show file size (default)
 * - `views`: Show total view count from Hydrus
 * - `viewtime`: Show total viewtime from Hydrus
 * - `lastViewedLocal`: Show last viewed time from local watch history
 * - `lastViewedRemote`: Show last viewed time from Hydrus API
 */
export type ThumbnailInfoMode =
  "filesize" | "views" | "viewtime" | "lastViewedLocal" | "lastViewedRemote";

interface ThumbnailGalleryItemContextValue {
  /** What to show in the info slot (default: 'filesize') */
  infoMode: ThumbnailInfoMode;
  /** Local watch history entries for looking up lastViewedLocal */
  localHistoryEntries?: Array<WatchHistoryEntry>;
  /** File IDs to use for review actions and review-from-here. */
  reviewFileIds?: Array<number>;
  /** Source view to hide files from when review hide settings apply. */
  reviewSource?: ReviewSource;
}

interface ThumbnailGalleryContextValue extends ThumbnailGalleryModel {
  presentation: {
    infoMode: ThumbnailInfoMode;
    localHistoryEntries?: Array<WatchHistoryEntry>;
  };
}

const ThumbnailGalleryContext =
  createContext<ThumbnailGalleryContextValue | null>(null);
const ThumbnailGalleryItemContext =
  createContext<ThumbnailGalleryItemContextValue | null>(null);

interface ThumbnailGalleryItemContextRootProps {
  children: React.ReactNode;
  /** What to show in the info slot (default: 'filesize') */
  infoMode?: ThumbnailInfoMode;
  /** Local watch history entries for looking up lastViewedLocal */
  localHistoryEntries?: Array<WatchHistoryEntry>;
  /** File IDs to use for review actions and review-from-here. */
  reviewFileIds?: Array<number>;
  /** Source view to hide files from when review hide settings apply. */
  reviewSource?: ReviewSource;
}

export function ThumbnailGalleryItemContextRoot({
  children,
  infoMode = "filesize",
  localHistoryEntries,
  reviewFileIds,
  reviewSource,
}: ThumbnailGalleryItemContextRootProps) {
  const value = useMemo(
    () => ({
      infoMode,
      localHistoryEntries,
      reviewFileIds,
      reviewSource,
    }),
    [infoMode, localHistoryEntries, reviewFileIds, reviewSource],
  );

  return (
    <ThumbnailGalleryItemContext.Provider value={value}>
      {children}
    </ThumbnailGalleryItemContext.Provider>
  );
}

interface ThumbnailGalleryRootProps {
  children: React.ReactNode;
  model: ThumbnailGalleryModel;
  /** What to show in the info slot (default: 'filesize') */
  infoMode?: ThumbnailInfoMode;
  /** Local watch history entries for looking up lastViewedLocal */
  localHistoryEntries?: Array<WatchHistoryEntry>;
}

export function ThumbnailGalleryRoot({
  children,
  model,
  infoMode,
  localHistoryEntries,
}: ThumbnailGalleryRootProps) {
  const value = useMemo(
    () => ({
      state: model.state,
      actions: model.actions,
      meta: model.meta,
      presentation: {
        infoMode: infoMode ?? "filesize",
        localHistoryEntries,
      },
    }),
    [model.state, model.actions, model.meta, infoMode, localHistoryEntries],
  );

  return (
    <ThumbnailGalleryContext.Provider value={value}>
      <ThumbnailGalleryItemContextRoot
        infoMode={value.presentation.infoMode}
        localHistoryEntries={value.presentation.localHistoryEntries}
        reviewFileIds={value.state.view.reviewFileIds}
        reviewSource={value.meta.reviewSource}
      >
        {children}
      </ThumbnailGalleryItemContextRoot>
    </ThumbnailGalleryContext.Provider>
  );
}

export function useThumbnailGalleryContext(): ThumbnailGalleryContextValue {
  const context = useContext(ThumbnailGalleryContext);

  if (!context) {
    throw new Error(
      "useThumbnailGalleryContext must be used within ThumbnailGalleryRoot",
    );
  }

  return context;
}

export function useThumbnailGalleryItemContext(): ThumbnailGalleryItemContextValue {
  const context = useContext(ThumbnailGalleryItemContext);

  if (!context) {
    throw new Error(
      "useThumbnailGalleryItemContext must be used within ThumbnailGalleryRoot or ThumbnailGalleryItemContextRoot",
    );
  }

  return context;
}
