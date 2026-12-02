// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { FileDetail } from "@/components/file-detail/file-detail";
import { useFileContextNavigation } from "@/hooks/use-file-context-navigation";
import { useGalleryContextFileIds } from "@/hooks/use-gallery-context-file-ids";
import { useReviewDirectionFileIds } from "@/stores/review-queue-store";
import { fileRouteBeforeLoad } from "@/lib/file-route-title";

export const Route = createFileRoute(
  "/_auth/(review)/review/results/$direction/$fileId",
)({
  component: RouteComponent,
  beforeLoad: fileRouteBeforeLoad,
});

function RouteComponent() {
  const { direction, fileId } = Route.useParams();
  const fileIdNum = Number(fileId);
  const sourceFileIds = useReviewDirectionFileIds(direction);
  const fileIds = useGalleryContextFileIds({
    sourceFileIds,
    filterViewKey: `reviewResults:${direction}`,
  });
  const { navActions, imageNavigation, shouldFallback } =
    useFileContextNavigation({
      fileId: fileIdNum,
      fileIds,
      isLoading: false,
      isError: false,
      contextRoute: "/review/results/$direction/$fileId",
      buildParams: (id) => ({ direction, fileId: String(id) }),
    });

  if (shouldFallback) return null;

  return (
    <FileDetail
      fileId={fileIdNum}
      prependActions={navActions}
      imageNavigation={imageNavigation}
    />
  );
}
