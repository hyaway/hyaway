// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Link, createFileRoute, linkOptions } from "@tanstack/react-router";
import { PageHeading } from "@/components/page-shell/page-heading";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { EmptyState } from "@/components/page-shell/empty-state";
import { Button } from "@/components/ui-primitives/button";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
import { ThumbnailGalleryRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { ThumbnailGalleryFloatingFooter } from "@/components/thumbnail-gallery/thumbnail-gallery-floating-footer";
import { ThumbnailGalleryDisplaySettingsPopover } from "@/components/thumbnail-gallery/thumbnail-gallery-display-settings-popover";
import { useThumbnailGalleryModel } from "@/components/thumbnail-gallery/use-thumbnail-gallery-model";
import { useReviewDirectionFileIds } from "@/stores/review-queue-store";
import type { FileLinkBuilder } from "@/components/thumbnail-gallery/thumbnail-gallery-item";

export const Route = createFileRoute(
  "/_auth/(review)/review/results/$direction/",
)({
  component: GroupGallery,
});

function GroupGallery() {
  const { direction } = Route.useParams();
  const { getTitle } = Route.useRouteContext();
  const fileIds = useReviewDirectionFileIds(direction);
  const gallery = useThumbnailGalleryModel({
    fileIds,
    filterViewKey: `reviewResults:${direction}`,
  });
  const { hiddenLabel, visibleFileIds } = gallery.state;
  const getFileLink: FileLinkBuilder = (fileId) =>
    linkOptions({
      to: "/review/results/$direction/$fileId",
      params: { direction, fileId: String(fileId) },
    });
  return (
    <>
      <PageHeading
        title={`${getTitle()} (${visibleFileIds.length} ${visibleFileIds.length === 1 ? "file" : "files"}${hiddenLabel ? `, ${hiddenLabel}` : ""})`}
      />
      <PageHeaderActions>
        <ThumbnailGalleryDisplaySettingsPopover
          filterViewKey={gallery.meta.filterViewKey}
        />
      </PageHeaderActions>
      {fileIds.length > 0 ? (
        <ThumbnailGalleryRoot model={gallery}>
          <ThumbnailGallery model={gallery} getFileLink={getFileLink} />
          <ThumbnailGalleryFloatingFooter model={gallery} />
        </ThumbnailGalleryRoot>
      ) : (
        <EmptyState
          message="No reviewed files in this group."
          action={
            <Button render={<Link to="/review/results" />} nativeButton={false}>
              Back to results
            </Button>
          }
        />
      )}
    </>
  );
}
