// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";

import { FileDetail } from "@/components/file-detail/file-detail";
import { useFileContextNavigation } from "@/hooks/use-file-context-navigation";
import { useGalleryContextFileIds } from "@/hooks/use-gallery-context-file-ids";
import { useRecentlyTrashedFilesQuery } from "@/integrations/hydrus-api/queries/search";
import { fileRouteBeforeLoad } from "@/lib/file-route-title";

export const Route = createFileRoute(
  "/_auth/(galleries)/recently-trashed/$fileId",
)({
  component: RouteComponent,
  beforeLoad: fileRouteBeforeLoad,
});

function RouteComponent() {
  const { fileId } = Route.useParams();
  const fileIdNum = Number(fileId);

  // Load the context (list of file IDs in this gallery)
  const { data, isLoading, isError } = useRecentlyTrashedFilesQuery();

  const fileIds = useGalleryContextFileIds({
    sourceFileIds: data ? (data.file_ids ?? []) : undefined,
    hiddenFileViewData: data,
    reviewSource: { type: "predefinedSearch", key: "recentlyTrashed" },
  });

  const buildParams = (fid: number) => ({ fileId: String(fid) });

  const { navActions, imageNavigation, shouldFallback } =
    useFileContextNavigation({
      fileId: fileIdNum,
      fileIds,
      isLoading,
      isError,
      contextRoute: "/recently-trashed/$fileId",
      buildParams,
    });

  // While redirecting, show nothing (or could show loading)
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
