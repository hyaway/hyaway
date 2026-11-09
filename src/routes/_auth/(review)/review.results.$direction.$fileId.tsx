// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FileDetail } from "@/components/file-detail/file-detail";
import { useFileContextNavigation } from "@/hooks/use-file-context-navigation";
import { useReviewQueueHistory } from "@/stores/review-queue-store";

export const Route = createFileRoute(
  "/_auth/(review)/review/results/$direction/$fileId",
)({
  component: RouteComponent,
  beforeLoad: ({ params }) => ({
    getTitle: () => `File ${params.fileId}`,
  }),
});

function RouteComponent() {
  const { direction, fileId } = Route.useParams();
  const fileIdNum = Number(fileId);
  const history = useReviewQueueHistory();
  const fileIds = useMemo(
    () =>
      history
        .filter((entry) => entry.direction === direction)
        .map((entry) => entry.fileId),
    [history, direction],
  );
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
