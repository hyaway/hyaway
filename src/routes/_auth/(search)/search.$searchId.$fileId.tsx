// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";

import { FileDetail } from "@/components/file-detail/file-detail";
import { useFileContextNavigation } from "@/hooks/use-file-context-navigation";
import { useGalleryContextFileIds } from "@/hooks/use-gallery-context-file-ids";
import { isNamespaceSortConfig } from "@/stores/search-defaults";
import { useCommittedSearch } from "@/stores/search-queries-store";
import { fileRouteBeforeLoad } from "@/lib/file-route-title";
import { useCommittedSearchFilesQuery } from "./-hooks/use-committed-search-query";

export const Route = createFileRoute(
  "/_auth/(search)/search/$searchId/$fileId",
)({
  component: RouteComponent,
  beforeLoad: fileRouteBeforeLoad,
});

function RouteComponent() {
  const { searchId, fileId } = Route.useParams();
  const fileIdNum = Number(fileId);

  const { data, isLoading, isError } = useCommittedSearchFilesQuery(searchId);
  const committed = useCommittedSearch(searchId);
  const namespaceSort =
    committed && isNamespaceSortConfig(committed.sort)
      ? committed.sort
      : undefined;

  const fileIds = useGalleryContextFileIds({
    sourceFileIds: data ? (data.file_ids ?? []) : undefined,
    hiddenFileViewData: data,
    reviewSource: { type: "searchPage", entryKey: searchId },
    namespaceSort,
    currentFileId: fileIdNum,
  });

  const buildParams = (fid: number) => ({
    searchId,
    fileId: String(fid),
  });

  const { navActions, imageNavigation, shouldFallback } =
    useFileContextNavigation({
      fileId: fileIdNum,
      fileIds,
      isLoading,
      isError,
      contextRoute: "/search/$searchId/$fileId",
      buildParams,
    });

  if (shouldFallback) {
    return null;
  }

  return (
    <FileDetail
      fileId={fileIdNum}
      prependActions={navActions}
      imageNavigation={imageNavigation}
    />
  );
}
