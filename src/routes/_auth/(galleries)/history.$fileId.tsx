// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";

import { FileDetail } from "@/components/file-detail/file-detail";
import { useFileContextNavigation } from "@/hooks/use-file-context-navigation";
import { useGalleryContextFileIds } from "@/hooks/use-gallery-context-file-ids";
import { useWatchHistoryFileIds } from "@/stores/watch-history-store";
import { fileRouteBeforeLoad } from "@/lib/file-route-title";

export const Route = createFileRoute("/_auth/(galleries)/history/$fileId")({
  component: RouteComponent,
  beforeLoad: fileRouteBeforeLoad,
});

function RouteComponent() {
  const { fileId } = Route.useParams();
  const fileIdNum = Number(fileId);

  // Load the context (list of file IDs in history)
  const sourceFileIds = useWatchHistoryFileIds();
  const fileIds = useGalleryContextFileIds({
    sourceFileIds,
    filterViewKey: "localHistory",
  });

  const buildParams = (fid: number) => ({ fileId: String(fid) });

  const { navActions, imageNavigation, shouldFallback } =
    useFileContextNavigation({
      fileId: fileIdNum,
      fileIds,
      isLoading: false,
      isError: false,
      contextRoute: "/history/$fileId",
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
      trackLocalWatchHistory={false}
    />
  );
}
