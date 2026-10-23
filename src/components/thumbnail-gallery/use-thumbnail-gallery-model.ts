// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { useThumbnailGalleryMetadataLoader } from "./use-thumbnail-gallery-metadata-loader";
import { useThumbnailGalleryView } from "./use-thumbnail-gallery-view";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ViewCacheData } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type { useInfiniteGetFilesMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import type { NamespaceSortConfig } from "@/stores/search-defaults";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { ThumbnailGalleryView } from "./use-thumbnail-gallery-view";
import { useHiddenFileView } from "@/hooks/use-hidden-file-view";

export interface ThumbnailGalleryModel {
  state: {
    sourceFileIds: ReadonlyArray<number>;
    hiddenFileIds: ReadonlyArray<number>;
    visibleFileIds: ReadonlyArray<number>;
    hiddenLabel: string;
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
  };
}

export function useThumbnailGalleryModel({
  fileIds,
  hiddenFileViewData,
  reviewSource,
  namespaceSort,
  requestAllMetadata,
}: {
  fileIds: Array<number>;
  hiddenFileViewData?: ViewCacheData | null;
  reviewSource?: ReviewSource;
  namespaceSort?: NamespaceSortConfig;
  requestAllMetadata?: boolean;
}): ThumbnailGalleryModel {
  const {
    metadataQuery,
    shouldLoadAllMetadata,
    hasLoadedAllMetadata,
    loadAllMetadataAction,
  } = useThumbnailGalleryMetadataLoader(fileIds, { requestAllMetadata });
  const { hiddenFileIds, visibleFileIds, hiddenLabel, showHiddenFilesAction } =
    useHiddenFileView({
      data: hiddenFileViewData,
      fileIds,
      source: reviewSource,
    });
  const galleryView = useThumbnailGalleryView({
    sourceFileIds: fileIds,
    data: metadataQuery.data,
    hiddenFileIds,
    namespaceSort,
  });

  return useMemo(
    () => ({
      state: {
        sourceFileIds: fileIds,
        hiddenFileIds,
        visibleFileIds,
        hiddenLabel,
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
      },
    }),
    [
      fileIds,
      hiddenFileIds,
      visibleFileIds,
      hiddenLabel,
      galleryView,
      loadAllMetadataAction,
      showHiddenFilesAction,
      metadataQuery,
      shouldLoadAllMetadata,
      hasLoadedAllMetadata,
      reviewSource,
    ],
  );
}
