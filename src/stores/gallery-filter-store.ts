// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReviewSource } from "@/stores/review-queue-store";

export type FileStatusFilter = "inbox" | "archived" | "trashed" | "deleted";

export const FILE_STATUS_FILTER_ORDER: ReadonlyArray<FileStatusFilter> = [
  "inbox",
  "archived",
  "trashed",
  "deleted",
];

const EMPTY_HIDDEN_STATUSES: ReadonlyArray<FileStatusFilter> = [];

/**
 * Status-specific routes should not inherit a default that hides their own
 * primary status (e.g. "Recently archived" ignores a default hiding "archived").
 * Explicit per-view session overrides still apply verbatim.
 */
const VIEW_EXCLUDED_DEFAULT_STATUSES: Partial<
  Record<string, ReadonlyArray<FileStatusFilter>>
> = {
  "predefinedSearch:recentlyArchived": ["archived"],
  "predefinedSearch:recentlyTrashed": ["trashed"],
  "predefinedSearch:recentlyInboxed": ["inbox"],
  "predefinedSearch:randomInbox": ["inbox"],
};

export type FileStatusTarget = Pick<
  FileMetadata,
  "is_inbox" | "is_trashed" | "is_deleted"
>;

/**
 * Trash/deleted state is orthogonal to inbox/archive:
 * - Trashed files are controlled by "trashed" regardless of is_inbox.
 * - Permanently deleted files are controlled by "deleted" regardless of is_inbox.
 * - Active (non-trashed, non-deleted) files are controlled by "inbox" or "archived".
 */
export function isFileHiddenByStatusFilter(
  file: FileStatusTarget,
  hiddenStatuses: ReadonlyArray<FileStatusFilter> | undefined,
): boolean {
  if (!hiddenStatuses?.length) return false;

  if (file.is_trashed) {
    return hiddenStatuses.includes("trashed");
  }
  if (file.is_deleted) {
    return hiddenStatuses.includes("deleted");
  }
  if (file.is_inbox) {
    return hiddenStatuses.includes("inbox");
  }
  return hiddenStatuses.includes("archived");
}

export function getGalleryFilterViewKey(
  source?: ReviewSource,
  fallbackKey?: string,
): string | undefined {
  if (fallbackKey) return fallbackKey;
  if (!source) return undefined;

  switch (source.type) {
    case "remotePage":
      return `remotePage:${source.pageKey}`;
    case "searchPage":
      return `searchPage:${source.entryKey}`;
    case "predefinedSearch":
      return `predefinedSearch:${source.key}`;
    default:
      source satisfies never;
      return undefined;
  }
}

export function getEffectiveDefaultHiddenStatuses(
  defaultHiddenStatuses: ReadonlyArray<FileStatusFilter>,
  viewKey: string | undefined,
): ReadonlyArray<FileStatusFilter> {
  if (defaultHiddenStatuses.length === 0) return EMPTY_HIDDEN_STATUSES;
  if (!viewKey) return defaultHiddenStatuses;

  const excluded = VIEW_EXCLUDED_DEFAULT_STATUSES[viewKey];
  if (!excluded?.length) return defaultHiddenStatuses;

  const filtered = defaultHiddenStatuses.filter(
    (status) => !excluded.includes(status),
  );
  return filtered.length === 0 ? EMPTY_HIDDEN_STATUSES : filtered;
}

export function areStatusListsEqual(
  left: ReadonlyArray<FileStatusFilter>,
  right: ReadonlyArray<FileStatusFilter>,
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return false;
  }
  return true;
}

function normalizeStatuses(
  statuses: ReadonlyArray<FileStatusFilter>,
): ReadonlyArray<FileStatusFilter> {
  if (statuses.length === 0) return EMPTY_HIDDEN_STATUSES;
  const set = new Set(statuses);
  const ordered = FILE_STATUS_FILTER_ORDER.filter((status) => set.has(status));
  return ordered.length === 0 ? EMPTY_HIDDEN_STATUSES : ordered;
}

interface GalleryFilterState {
  /** Persisted default statuses to hide across galleries */
  defaultHiddenStatuses: ReadonlyArray<FileStatusFilter>;
  /** Session-only per-view overrides (undefined = inherit default; [] = show all) */
  overridesByView: Record<string, ReadonlyArray<FileStatusFilter>>;
  actions: {
    toggleStatusVisible: (viewKey: string, status: FileStatusFilter) => void;
    showAllStatuses: (viewKey: string) => void;
    hideAllStatuses: (viewKey: string) => void;
    resetViewToDefault: (viewKey: string) => void;
    setViewAsDefault: (viewKey: string) => void;
    toggleDefaultStatusVisible: (status: FileStatusFilter) => void;
    setDefaultHiddenStatuses: (
      statuses: ReadonlyArray<FileStatusFilter>,
    ) => void;
    resetDefaults: () => void;
    resetAll: () => void;
  };
}

function resolveViewStatuses(
  state: Pick<GalleryFilterState, "defaultHiddenStatuses" | "overridesByView">,
  viewKey: string,
): ReadonlyArray<FileStatusFilter> {
  if (viewKey in state.overridesByView) {
    return state.overridesByView[viewKey];
  }
  return getEffectiveDefaultHiddenStatuses(
    state.defaultHiddenStatuses,
    viewKey,
  );
}

function withViewOverride(
  state: Pick<GalleryFilterState, "defaultHiddenStatuses" | "overridesByView">,
  viewKey: string,
  nextStatuses: ReadonlyArray<FileStatusFilter>,
): Record<string, ReadonlyArray<FileStatusFilter>> {
  const normalized = normalizeStatuses(nextStatuses);
  const effectiveDefault = getEffectiveDefaultHiddenStatuses(
    state.defaultHiddenStatuses,
    viewKey,
  );

  if (areStatusListsEqual(normalized, effectiveDefault)) {
    if (!(viewKey in state.overridesByView)) return state.overridesByView;
    const { [viewKey]: _removed, ...rest } = state.overridesByView;
    return rest;
  }

  return {
    ...state.overridesByView,
    [viewKey]: normalized,
  };
}

const useGalleryFilterStore = create<GalleryFilterState>()(
  persist(
    (set) => ({
      defaultHiddenStatuses: EMPTY_HIDDEN_STATUSES,
      overridesByView: {},
      actions: {
        toggleStatusVisible: (viewKey, status) =>
          set((state) => {
            const current = resolveViewStatuses(state, viewKey);
            const next = current.includes(status)
              ? current.filter((item) => item !== status)
              : [...current, status];
            return {
              overridesByView: withViewOverride(state, viewKey, next),
            };
          }),
        showAllStatuses: (viewKey) =>
          set((state) => ({
            overridesByView: withViewOverride(
              state,
              viewKey,
              EMPTY_HIDDEN_STATUSES,
            ),
          })),
        hideAllStatuses: (viewKey) =>
          set((state) => ({
            overridesByView: withViewOverride(
              state,
              viewKey,
              FILE_STATUS_FILTER_ORDER,
            ),
          })),
        resetViewToDefault: (viewKey) =>
          set((state) => {
            if (!(viewKey in state.overridesByView)) return state;
            const { [viewKey]: _removed, ...rest } = state.overridesByView;
            return { overridesByView: rest };
          }),
        setViewAsDefault: (viewKey) =>
          set((state) => {
            const nextDefault = normalizeStatuses(
              resolveViewStatuses(state, viewKey),
            );
            const { [viewKey]: _removed, ...rest } = state.overridesByView;
            return {
              defaultHiddenStatuses: nextDefault,
              overridesByView: rest,
            };
          }),
        toggleDefaultStatusVisible: (status) =>
          set((state) => {
            const current = state.defaultHiddenStatuses;
            const next = current.includes(status)
              ? current.filter((item) => item !== status)
              : [...current, status];
            return { defaultHiddenStatuses: normalizeStatuses(next) };
          }),
        setDefaultHiddenStatuses: (statuses) =>
          set({ defaultHiddenStatuses: normalizeStatuses(statuses) }),
        resetDefaults: () =>
          set({ defaultHiddenStatuses: EMPTY_HIDDEN_STATUSES }),
        resetAll: () =>
          set({
            defaultHiddenStatuses: EMPTY_HIDDEN_STATUSES,
            overridesByView: {},
          }),
      },
    }),
    {
      name: "hyaway-gallery-filter-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ defaultHiddenStatuses }) => ({ defaultHiddenStatuses }),
    },
  ),
);

export const useDefaultGalleryHiddenStatuses = () =>
  useGalleryFilterStore((state) => state.defaultHiddenStatuses);

export const useHasGalleryFilterOverride = (viewKey: string | undefined) =>
  useGalleryFilterStore(
    (state) => viewKey !== undefined && viewKey in state.overridesByView,
  );

export const useGalleryHiddenStatuses = (
  viewKey: string | undefined,
): ReadonlyArray<FileStatusFilter> => {
  const override = useGalleryFilterStore((state) =>
    viewKey !== undefined ? state.overridesByView[viewKey] : undefined,
  );
  const defaultHiddenStatuses = useGalleryFilterStore(
    (state) => state.defaultHiddenStatuses,
  );

  return useMemo(() => {
    if (!viewKey) return EMPTY_HIDDEN_STATUSES;
    if (override !== undefined) return override;
    return getEffectiveDefaultHiddenStatuses(defaultHiddenStatuses, viewKey);
  }, [viewKey, override, defaultHiddenStatuses]);
};

export const useGalleryFilterActions = () =>
  useGalleryFilterStore((state) => state.actions);

setupCrossTabSync(useGalleryFilterStore);
