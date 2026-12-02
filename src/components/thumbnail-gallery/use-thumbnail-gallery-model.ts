// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { useHiddenFileView } from "@/hooks/use-hidden-file-view";
import {
  getGalleryFilterViewKey,
  useGalleryHiddenStatuses,
} from "@/stores/gallery-filter-store";
import { useThumbnailGalleryMetadataLoader } from "./use-thumbnail-gallery-metadata-loader";
import { useThumbnailGalleryView } from "./use-thumbnail-gallery-view";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ViewCacheData } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type { useInfiniteGetFilesMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import type { FileStatusFilter } from "@/stores/gallery-filter-store";
import type { NamespaceSortConfig } from "@/stores/search-defaults";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { ThumbnailGalleryView } from "./use-thumbnail-gallery-view";

function formatCombinedHiddenLabel(
  manualHiddenLabel: string,
  statusFilteredCount: number,
): string {
  const filterLabel =
    statusFilteredCount > 0 ? `${statusFilteredCount} filtered` : "";
  if (manualHiddenLabel && filterLabel) {
    return `${manualHiddenLabel}, ${filterLabel}`;
  }
  return manualHiddenLabel || filterLabel;
}

export interface ThumbnailGalleryModel {
  state: {
    sourceFileIds: ReadonlyArray<number>;
    hiddenFileIds: ReadonlyArray<number>;
    visibleFileIds: ReadonlyArray<number>;
    hiddenLabel: string;
    hiddenStatuses: ReadonlyArray<FileStatusFilter>;
    statusFilteredCount: number;
    view: ThumbnailGalleryView;
  };
  actions: {
    loadAllMetadata: FloatingFooterAction;
    showHiddenFiles: FloatingFooterAction | null;
  };
  meta: {
    metadataQuery: ReturnType<typeof useInfiniteGetFilesMetadata>;
    shouldLoadAllMetadata: boolean;
    hasLoadedAllMetadata: boolean;
    reviewSource?: ReviewSource;
    filterViewKey?: string;
  };
}

export function useThumbnailGalleryModel({
  fileIds,
  hiddenFileViewData,
  reviewSource,
  filterViewKey,
  namespaceSort,
  requestAllMetadata,
}: {
  fileIds: Array<number>;
  hiddenFileViewData?: ViewCacheData | null;
  reviewSource?: ReviewSource;
  filterViewKey?: string;
  namespaceSort?: NamespaceSortConfig;
  requestAllMetadata?: boolean;
}): ThumbnailGalleryModel {
  const resolvedFilterViewKey = getGalleryFilterViewKey(
    reviewSource,
    filterViewKey,
  );
  const hiddenStatuses = useGalleryHiddenStatuses(resolvedFilterViewKey);
  const {
    metadataQuery,
    shouldLoadAllMetadata,
    hasLoadedAllMetadata,
    loadAllMetadataAction,
  } = useThumbnailGalleryMetadataLoader(fileIds, { requestAllMetadata });
  const {
    hiddenFileIds: manualHiddenFileIds,
    hiddenLabel: manualHiddenLabel,
    showHiddenFilesAction,
  } = useHiddenFileView({
    data: hiddenFileViewData,
    fileIds,
    source: reviewSource,
  });
  const galleryView = useThumbnailGalleryView({
    sourceFileIds: fileIds,
    data: metadataQuery.data,
    hiddenFileIds: manualHiddenFileIds,
    hiddenStatuses,
    namespaceSort,
  });
  const hiddenLabel = formatCombinedHiddenLabel(
    manualHiddenLabel,
    galleryView.statusFilteredCount,
  );

  return useMemo(
    () => ({
      state: {
        sourceFileIds: fileIds,
        hiddenFileIds: galleryView.effectiveHiddenFileIds,
        visibleFileIds: galleryView.visibleFileIds,
        hiddenLabel,
        hiddenStatuses,
        statusFilteredCount: galleryView.statusFilteredCount,
        view: galleryView,
      },
      actions: {
        loadAllMetadata: loadAllMetadataAction,
        showHiddenFiles: showHiddenFilesAction,
      },
      meta: {
        metadataQuery,
        shouldLoadAllMetadata,
        hasLoadedAllMetadata,
        reviewSource,
        filterViewKey: resolvedFilterViewKey,
      },
    }),
    [
      fileIds,
      hiddenLabel,
      hiddenStatuses,
      galleryView,
      loadAllMetadataAction,
      showHiddenFilesAction,
      metadataQuery,
      shouldLoadAllMetadata,
      hasLoadedAllMetadata,
      reviewSource,
      resolvedFilterViewKey,
    ],
  );
}
