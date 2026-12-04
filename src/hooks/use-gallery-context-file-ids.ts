// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useMemo, useRef } from "react";
import {
  getNavigationFileIds,
  getStatusFilteredFileIds,
  mergeHiddenFileIds,
  useThumbnailGalleryView,
} from "@/components/thumbnail-gallery/use-thumbnail-gallery-view";
import { getHiddenFileIds } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useInfiniteGetFilesMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import {
  getGalleryFilterViewKey,
  useGalleryHiddenStatuses,
} from "@/stores/gallery-filter-store";
import type { ViewCacheData } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { NamespaceSortConfig } from "@/stores/search-defaults";

const EMPTY_FILE_IDS: Array<number> = [];

/**
 * Derives effective contextual file IDs for a `$fileId` route from React Query
 * caches (manual hidden files + active per-view status filters + optional
 * namespace sorting), keeping any file IDs that were visible during this
 * mounted viewing session in place so mutating the current file (e.g.,
 * archiving or trashing) does not drop it from prev/next navigation.
 */
export function useGalleryContextFileIds({
  sourceFileIds,
  hiddenFileViewData,
  reviewSource,
  filterViewKey,
  namespaceSort,
  currentFileId,
}: {
  sourceFileIds: Array<number> | undefined;
  hiddenFileViewData?: ViewCacheData | null;
  reviewSource?: ReviewSource;
  filterViewKey?: string;
  namespaceSort?: NamespaceSortConfig;
  currentFileId?: number;
}): Array<number> | undefined {
  const resolvedFilterViewKey = getGalleryFilterViewKey(
    reviewSource,
    filterViewKey,
  );
  const hiddenStatuses = useGalleryHiddenStatuses(resolvedFilterViewKey);
  const hasStatusFilter = hiddenStatuses.length > 0;
  const needsMetadata = hasStatusFilter || !!namespaceSort;

  const metadataQuery = useInfiniteGetFilesMetadata(
    needsMetadata && sourceFileIds ? sourceFileIds : EMPTY_FILE_IDS,
    false,
  );
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = metadataQuery;

  // Capture hidden IDs once when data arrives; anything hidden *after* mount
  // stays in place without ever iterating over all visible sourceFileIds.
  const initialHiddenRef = useRef<{
    key: string | undefined;
    captured: boolean;
    ids: ReadonlySet<number> | null;
  }>({
    key: resolvedFilterViewKey,
    captured: false,
    ids: null,
  });

  if (initialHiddenRef.current.key !== resolvedFilterViewKey) {
    initialHiddenRef.current = {
      key: resolvedFilterViewKey,
      captured: false,
      ids: null,
    };
  }

  const stableHiddenFileIds = useMemo(() => {
    if (!sourceFileIds) return undefined;

    const manualHiddenIds = getHiddenFileIds(hiddenFileViewData);
    const loadedMetadata =
      hasStatusFilter && metadataQuery.data
        ? metadataQuery.data.pages.flatMap((page) => page.metadata)
        : undefined;
    const statusFilteredIds = loadedMetadata
      ? getStatusFilteredFileIds(loadedMetadata, hiddenStatuses)
      : EMPTY_FILE_IDS;
    const effectiveHiddenIds = mergeHiddenFileIds(
      manualHiddenIds,
      statusFilteredIds,
    );

    const isMetadataReady =
      !hasStatusFilter || metadataQuery.data !== undefined;
    if (!initialHiddenRef.current.captured && isMetadataReady) {
      initialHiddenRef.current.captured = true;
      initialHiddenRef.current.ids =
        effectiveHiddenIds.length > 0 ? new Set(effectiveHiddenIds) : null;
    }

    const initialHiddenIds = initialHiddenRef.current.ids;
    if (!initialHiddenIds || effectiveHiddenIds.length === 0) {
      return EMPTY_FILE_IDS;
    }

    const keptHidden = effectiveHiddenIds.filter((fileId) =>
      initialHiddenIds.has(fileId),
    );
    return keptHidden.length === 0 ? EMPTY_FILE_IDS : keptHidden;
  }, [
    sourceFileIds,
    hiddenFileViewData,
    hasStatusFilter,
    metadataQuery.data,
    hiddenStatuses,
  ]);

  const galleryView = useThumbnailGalleryView({
    sourceFileIds: sourceFileIds ?? EMPTY_FILE_IDS,
    data: needsMetadata ? metadataQuery.data : undefined,
    hiddenFileIds: stableHiddenFileIds,
    namespaceSort,
  });

  const navigationFileIds = getNavigationFileIds({
    visibleFileIds: galleryView.visibleFileIds,
    visibleLoadedFileIds: galleryView.visibleLoadedFileIds,
    namespaceSort,
  });

  const shouldResolveNamespaceNavigation =
    !!namespaceSort &&
    sourceFileIds !== undefined &&
    currentFileId !== undefined &&
    galleryView.visibleFileIds.includes(currentFileId) &&
    !navigationFileIds.includes(currentFileId);
  const shouldFetchNamespaceNavigationPage =
    shouldResolveNamespaceNavigation && !!hasNextPage && !isFetchingNextPage;

  useEffect(() => {
    if (!shouldFetchNamespaceNavigationPage) return;
    void fetchNextPage();
  }, [fetchNextPage, shouldFetchNamespaceNavigationPage]);

  if (!sourceFileIds) return undefined;
  if (shouldResolveNamespaceNavigation) return [currentFileId];
  return navigationFileIds;
}
