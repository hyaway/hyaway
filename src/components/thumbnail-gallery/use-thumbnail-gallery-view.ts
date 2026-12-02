// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useMemo, useRef } from "react";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import { isFileHiddenByStatusFilter } from "@/stores/gallery-filter-store";
import { getIncrementalNamespaceSortedItems } from "./thumbnail-gallery-namespace-sort";
import type { NamespaceSortedItemsState } from "./thumbnail-gallery-namespace-sort";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileStatusFilter } from "@/stores/gallery-filter-store";
import type { NamespaceSortConfig } from "@/stores/search-defaults";

const EMPTY_FILE_IDS: Array<number> = [];
const EMPTY_FILE_ID_SET: ReadonlySet<number> = new Set();

export function getStatusFilteredFileIds(
  items: ReadonlyArray<FileMetadata>,
  hiddenStatuses?: ReadonlyArray<FileStatusFilter>,
): Array<number> {
  if (!hiddenStatuses?.length || items.length === 0) return EMPTY_FILE_IDS;

  const filteredIds: Array<number> = [];
  for (const item of items) {
    if (isFileHiddenByStatusFilter(item, hiddenStatuses)) {
      filteredIds.push(item.file_id);
    }
  }
  return filteredIds.length === 0 ? EMPTY_FILE_IDS : filteredIds;
}

export function mergeHiddenFileIds(
  hiddenFileIds?: ReadonlyArray<number>,
  statusFilteredFileIds?: ReadonlyArray<number>,
): ReadonlyArray<number> {
  if (!statusFilteredFileIds?.length) {
    return hiddenFileIds?.length ? hiddenFileIds : EMPTY_FILE_IDS;
  }
  if (!hiddenFileIds?.length) {
    return statusFilteredFileIds;
  }

  const merged = new Set(hiddenFileIds);
  for (const fileId of statusFilteredFileIds) {
    merged.add(fileId);
  }
  return [...merged];
}

function toHiddenFileIdSet(
  hiddenFileIds?: ReadonlyArray<number> | ReadonlySet<number>,
): ReadonlySet<number> {
  if (!hiddenFileIds) return EMPTY_FILE_ID_SET;
  if ("size" in hiddenFileIds) return hiddenFileIds;
  return hiddenFileIds.length > 0 ? new Set(hiddenFileIds) : EMPTY_FILE_ID_SET;
}

export function getVisibleSourceFileIds(
  sourceFileIds: Array<number>,
  hiddenFileIds?: ReadonlyArray<number> | ReadonlySet<number>,
) {
  const hiddenFileIdSet = toHiddenFileIdSet(hiddenFileIds);
  if (hiddenFileIdSet.size === 0) return sourceFileIds;

  return sourceFileIds.filter((fileId) => !hiddenFileIdSet.has(fileId));
}

export function getVisibleLoadedItems(
  items: Array<FileMetadata>,
  hiddenFileIds?: ReadonlyArray<number> | ReadonlySet<number>,
) {
  const hiddenFileIdSet = toHiddenFileIdSet(hiddenFileIds);
  if (hiddenFileIdSet.size === 0) return items;

  return items.filter((item) => !hiddenFileIdSet.has(item.file_id));
}

export function getHybridSortedLoadedFileIds({
  sortedLoadedVisibleFileIds,
  remainingVisibleSourceFileIds,
}: {
  sortedLoadedVisibleFileIds: Array<number>;
  remainingVisibleSourceFileIds: Array<number>;
}) {
  return [...sortedLoadedVisibleFileIds, ...remainingVisibleSourceFileIds];
}

export function getNavigationFileIds({
  visibleFileIds,
  visibleLoadedFileIds,
  namespaceSort,
}: {
  visibleFileIds: Array<number>;
  visibleLoadedFileIds: Array<number>;
  namespaceSort?: NamespaceSortConfig;
}) {
  return namespaceSort ? visibleLoadedFileIds : visibleFileIds;
}

function useLoadedThumbnailGalleryView({
  loaded,
  effectiveHiddenFileIdSet,
  namespaceSort,
  allTagsServiceId,
}: {
  loaded: Array<FileMetadata>;
  effectiveHiddenFileIdSet: ReadonlySet<number>;
  namespaceSort?: NamespaceSortConfig;
  allTagsServiceId?: string;
}) {
  const namespaceSortStateRef = useRef<NamespaceSortedItemsState | undefined>(
    undefined,
  );
  const sortedLoadedResult = useMemo(() => {
    return getIncrementalNamespaceSortedItems({
      items: loaded,
      previousState: namespaceSortStateRef.current,
      namespaceSort,
      serviceKey: allTagsServiceId,
    });
  }, [loaded, namespaceSort, allTagsServiceId]);

  useEffect(() => {
    namespaceSortStateRef.current = sortedLoadedResult.state;
  }, [sortedLoadedResult.state]);

  return useMemo(() => {
    const visibleItems = getVisibleLoadedItems(
      sortedLoadedResult.items,
      effectiveHiddenFileIdSet,
    );

    return {
      loadedItemsCount: loaded.length,
      visibleItems,
      visibleFileIds: visibleItems.map((item) => item.file_id),
    };
  }, [loaded.length, sortedLoadedResult.items, effectiveHiddenFileIdSet]);
}

export function useThumbnailGalleryView({
  sourceFileIds,
  data,
  hiddenFileIds,
  hiddenStatuses,
  namespaceSort,
}: {
  sourceFileIds: Array<number>;
  data: { pages: Array<{ metadata: Array<FileMetadata> }> } | undefined;
  hiddenFileIds?: ReadonlyArray<number>;
  hiddenStatuses?: ReadonlyArray<FileStatusFilter>;
  namespaceSort?: NamespaceSortConfig;
}): ThumbnailGalleryView {
  const allTagsServiceId = useAllKnownTagsServiceQuery().data;

  const loaded = useMemo(
    () => (data ? data.pages.flatMap((page) => page.metadata) : []),
    [data],
  );

  const statusFilteredFileIds = useMemo(
    () => getStatusFilteredFileIds(loaded, hiddenStatuses),
    [loaded, hiddenStatuses],
  );

  const effectiveHiddenFileIds = useMemo(
    () => mergeHiddenFileIds(hiddenFileIds, statusFilteredFileIds),
    [hiddenFileIds, statusFilteredFileIds],
  );

  const effectiveHiddenFileIdSet = useMemo(
    () =>
      effectiveHiddenFileIds.length > 0
        ? new Set(effectiveHiddenFileIds)
        : EMPTY_FILE_ID_SET,
    [effectiveHiddenFileIds],
  );

  const statusFilteredCount = useMemo(() => {
    if (statusFilteredFileIds.length === 0) return 0;
    if (!hiddenFileIds?.length) return statusFilteredFileIds.length;
    const manualHiddenSet = new Set(hiddenFileIds);
    let count = 0;
    for (const fileId of statusFilteredFileIds) {
      if (!manualHiddenSet.has(fileId)) count++;
    }
    return count;
  }, [hiddenFileIds, statusFilteredFileIds]);

  // Source-order IDs drive total counts, unsorted navigation, and unloaded tails.
  const visibleFileIds = useMemo(
    () => getVisibleSourceFileIds(sourceFileIds, effectiveHiddenFileIdSet),
    [sourceFileIds, effectiveHiddenFileIdSet],
  );

  const {
    loadedItemsCount,
    visibleItems: visibleLoadedItems,
    visibleFileIds: visibleLoadedFileIds,
  } = useLoadedThumbnailGalleryView({
    loaded,
    effectiveHiddenFileIdSet,
    namespaceSort,
    allTagsServiceId,
  });
  // Namespace review uses the sorted loaded prefix plus the still-unloaded source tail.
  const reviewFileIds = useMemo(() => {
    if (!namespaceSort) return visibleFileIds;

    const remainingVisibleSourceFileIds = getVisibleSourceFileIds(
      sourceFileIds.slice(loadedItemsCount),
      effectiveHiddenFileIdSet,
    );

    return getHybridSortedLoadedFileIds({
      sortedLoadedVisibleFileIds: visibleLoadedFileIds,
      remainingVisibleSourceFileIds,
    });
  }, [
    namespaceSort,
    visibleFileIds,
    sourceFileIds,
    loadedItemsCount,
    effectiveHiddenFileIdSet,
    visibleLoadedFileIds,
  ]);
  return {
    totalItems: visibleFileIds.length,
    loadedItemsCount,
    visibleItemsCount: visibleLoadedItems.length,
    visibleFileIds,
    visibleLoadedItems,
    visibleLoadedFileIds,
    reviewFileIds,
    effectiveHiddenFileIds,
    effectiveHiddenFileIdSet,
    statusFilteredCount,
  };
}

export type ThumbnailGalleryView = {
  totalItems: number;
  loadedItemsCount: number;
  visibleItemsCount: number;
  visibleFileIds: Array<number>;
  visibleLoadedItems: Array<FileMetadata>;
  visibleLoadedFileIds: Array<number>;
  reviewFileIds: Array<number>;
  effectiveHiddenFileIds: ReadonlyArray<number>;
  effectiveHiddenFileIdSet: ReadonlySet<number>;
  statusFilteredCount: number;
};
