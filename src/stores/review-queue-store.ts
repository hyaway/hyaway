// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useShallow } from "zustand/shallow";
import type {
  ReviewFileAction,
  SwipeDirection,
  TagSwipeActionType,
  ValidRatingSwipeAction,
} from "@/stores/review-settings-store";

/** Previous state of a file before action, used for undo */
export type PreviousFileState = "inbox" | "archived" | "trashed" | null;

/** Rating type for restoration — derived from the source action type */
export type RatingActionType = ValidRatingSwipeAction["type"];

/** A single rating restoration entry */
export interface RatingRestoreEntry {
  serviceKey: string;
  actionType: RatingActionType;
  previousValue: boolean | number | null;
}

/** A single tag restoration entry for an edit that changed storage mappings. */
export interface TagRestoreEntry {
  serviceKey: string;
  tag: string;
  actionType: TagSwipeActionType;
}

/** Data needed to restore a file to its previous state */
export interface RestoreData {
  /** Coarse state before the decision; null when metadata was unavailable. */
  fileState: PreviousFileState;
  /** Optional for stored-history compatibility; false excludes the operation from Undo. */
  fileActionDispatched?: boolean;
  /** Ratings to restore (if any rating actions were taken) */
  ratings?: Array<RatingRestoreEntry>;
  /** Tags to restore (if any tag actions changed storage mappings) */
  tags?: Array<TagRestoreEntry>;
}

/** A single action record in the history stack */
export interface ReviewHistoryEntry {
  fileId: number;
  /** The swipe direction that triggered this action */
  direction: SwipeDirection;
  /** The file action that was performed (recorded at swipe time, not re-derived) */
  fileAction: ReviewFileAction;
  /** Data needed to undo this action */
  restore: RestoreData;
}

export type ReviewSource =
  | { type: "remotePage"; pageKey: string }
  | { type: "searchPage"; entryKey: string }
  | {
      type: "predefinedSearch";
      key:
        | "longestViewed"
        | "mostViewed"
        | "randomInbox"
        | "recentlyArchived"
        | "recentlyInboxed"
        | "recentlyTrashed"
        | "remoteWatchHistory";
    };

function isSameReviewSource(left: ReviewSource, right: ReviewSource) {
  switch (left.type) {
    case "remotePage":
      if (right.type !== "remotePage") return false;
      return left.pageKey === right.pageKey;
    case "searchPage":
      if (right.type !== "searchPage") return false;
      return left.entryKey === right.entryKey;
    case "predefinedSearch":
      if (right.type !== "predefinedSearch") return false;
      return left.key === right.key;
    default:
      left satisfies never;
      return false;
  }
}

function addReviewSource(
  sources: Array<ReviewSource>,
  source: ReviewSource | null | undefined,
) {
  if (!source) return sources;
  return hasReviewSource(sources, source) ? sources : [...sources, source];
}

function hasReviewSource(
  sources: Array<ReviewSource>,
  source: ReviewSource | null | undefined,
) {
  return !!source && sources.some((item) => isSameReviewSource(item, source));
}

function createFreshReviewQueueState(
  ids: Array<number>,
  source: ReviewSource | null | undefined,
) {
  return {
    fileIds: [...new Set(ids)],
    currentIndex: 0,
    history: [],
    sources: source ? [source] : [],
  };
}

function isReviewQueueComplete({
  currentIndex,
  fileIds,
}: Pick<ReviewQueueState, "currentIndex" | "fileIds">) {
  return fileIds.length > 0 && currentIndex >= fileIds.length;
}

/** Stats derived from action history, grouped by swipe direction */
export type ReviewDirectionStats = Record<SwipeDirection, number>;

type ReviewQueueState = {
  /** List of file IDs in the review queue */
  fileIds: Array<number>;
  /** Current index in the queue */
  currentIndex: number;
  /** Action history for undo (not persisted) */
  history: Array<ReviewHistoryEntry>;
  /** Source views that contributed files to this review queue. */
  sources: Array<ReviewSource>;

  actions: {
    /** Set the queue to a new list of file IDs (replaces existing, dedupes) */
    setQueue: (ids: Array<number>, source?: ReviewSource | null) => void;
    /** Add file IDs to the existing queue (dedupes) */
    addToQueue: (ids: Array<number>, source?: ReviewSource | null) => void;
    /** Clear the entire queue and reset index */
    clearQueue: () => void;
    /** Advance to the next item */
    advance: () => void;
    /** Record an action in history and advance */
    recordAction: (entry: ReviewHistoryEntry) => void;
    /** Undo the last action (decrements index, pops history) */
    undo: () => ReviewHistoryEntry | null;
    /** Clear action history (called on page exit) */
    clearHistory: () => void;
    /** Skip to end - sets currentIndex to end of queue */
    skipToEnd: () => void;
  };
};

const useReviewQueueStore = create<ReviewQueueState>()(
  persist(
    (set, get) => ({
      fileIds: [],
      currentIndex: 0,
      history: [],
      sources: [],

      actions: {
        setQueue: (ids, source = null) => {
          set(createFreshReviewQueueState(ids, source));
        },

        addToQueue: (ids, source) => {
          const { currentIndex, fileIds, sources } = get();
          const isComplete = isReviewQueueComplete({ currentIndex, fileIds });

          if (isComplete) {
            set(createFreshReviewQueueState(ids, source));
            return;
          }

          const existingSet = new Set(fileIds);
          const newIds = ids.filter((id) => !existingSet.has(id));
          const shouldAddSource = !!source && !hasReviewSource(sources, source);
          if (newIds.length > 0 || shouldAddSource) {
            set((state) => ({
              fileIds:
                newIds.length > 0
                  ? [...state.fileIds, ...newIds]
                  : state.fileIds,
              sources: addReviewSource(state.sources, source),
            }));
          }
        },

        clearQueue: () => {
          set({
            fileIds: [],
            currentIndex: 0,
            history: [],
            sources: [],
          });
        },

        advance: () => {
          const { currentIndex, fileIds } = get();
          if (currentIndex < fileIds.length) {
            set({ currentIndex: currentIndex + 1 });
          }
        },

        recordAction: (entry) => {
          const { history, currentIndex, fileIds } = get();
          if (currentIndex < fileIds.length) {
            set({
              history: [...history, entry],
              currentIndex: currentIndex + 1,
            });
          }
        },

        undo: () => {
          const { history, currentIndex } = get();
          if (history.length === 0 || currentIndex === 0) return null;

          const lastEntry = history[history.length - 1];
          set({
            history: history.slice(0, -1),
            currentIndex: currentIndex - 1,
          });
          return lastEntry;
        },

        clearHistory: () => {
          set({ history: [] });
        },

        skipToEnd: () => {
          const { fileIds } = get();
          set({ currentIndex: fileIds.length });
        },
      },
    }),
    {
      name: "hyaway-review-queue-state",
      storage: createJSONStorage(() => sessionStorage),
      // Persist full state - sessionStorage is ephemeral per tab/session
      partialize: (state) => ({
        fileIds: state.fileIds,
        currentIndex: state.currentIndex,
        history: state.history,
        sources: state.sources,
      }),
    },
  ),
);

// #region Selectors

/** Get the file IDs in the queue */
export const useReviewQueueFileIds = () =>
  useReviewQueueStore((state) => state.fileIds);

/** Get the current index in the queue */
export const useReviewQueueCurrentIndex = () =>
  useReviewQueueStore((state) => state.currentIndex);

/** Get the action history */
export const getReviewQueueHistory = () =>
  useReviewQueueStore.getState().history;

export const useReviewQueueHistory = () =>
  useReviewQueueStore((state) => state.history);

export const useReviewDirectionFileIds = (direction: string) =>
  useReviewQueueStore(
    useShallow((state) =>
      state.history
        .filter((entry) => entry.direction === direction)
        .map((entry) => entry.fileId),
    ),
  );

/** Get the source views that contributed files to the active review. */
export const useReviewQueueSources = () =>
  useReviewQueueStore((state) => state.sources);

/** Reject decision callbacks for completed, cleared, or no-longer-selected files. */
export function isActiveReviewFile(
  fileId: number | undefined,
): fileId is number {
  const { fileIds, currentIndex } = useReviewQueueStore.getState();
  return (
    fileId !== undefined &&
    currentIndex < fileIds.length &&
    fileIds[currentIndex] === fileId
  );
}

/** Get the current file ID (or undefined if done) */
export const useReviewQueueCurrentFileId = () =>
  useReviewQueueStore((state) => {
    const { fileIds, currentIndex } = state;
    return currentIndex < fileIds.length ? fileIds[currentIndex] : undefined;
  });

/** Get the total count of items in the queue */
export const useReviewQueueCount = () =>
  useReviewQueueStore((state) => state.fileIds.length);

/** Get the remaining count (total - currentIndex) */
export const useReviewQueueRemaining = () =>
  useReviewQueueStore((state) =>
    Math.max(0, state.fileIds.length - state.currentIndex),
  );

/** Check if the queue is complete */
export const getReviewQueueIsComplete = () =>
  isReviewQueueComplete(useReviewQueueStore.getState());

export const useReviewQueueIsComplete = () =>
  useReviewQueueStore(isReviewQueueComplete);

/** Check if the queue is empty */
export const getReviewQueueIsEmpty = () =>
  useReviewQueueStore.getState().fileIds.length === 0;

export const useReviewQueueIsEmpty = () =>
  useReviewQueueStore((state) => state.fileIds.length === 0);

/** Derive stats from history, grouped by swipe direction */
export const useReviewDirectionStats = (): ReviewDirectionStats =>
  useReviewQueueStore(
    useShallow((state) => {
      const stats: ReviewDirectionStats = {
        left: 0,
        right: 0,
        up: 0,
        down: 0,
      };
      for (const entry of state.history) {
        stats[entry.direction]++;
      }
      return stats;
    }),
  );

/** Get the next N file IDs for prefetching */
export const useReviewQueueNextFileIds = (count: number) =>
  useReviewQueueStore(
    useShallow((state) => {
      const { fileIds, currentIndex } = state;
      const start = currentIndex + 1;
      const end = Math.min(start + count, fileIds.length);
      return fileIds.slice(start, end);
    }),
  );

/** File IDs grouped by swipe direction (preserves action order) */
export type ReviewFileIdsByDirection = Record<SwipeDirection, Array<number>>;

/** Get actions */
export const useReviewQueueActions = () =>
  useReviewQueueStore((state) => state.actions);

// #endregion
