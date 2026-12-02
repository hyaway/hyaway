// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute, linkOptions } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { EmptyState } from "@/components/page-shell/empty-state";
import { PageError } from "@/components/page-shell/page-error";
import { PageFloatingFooter } from "@/components/page-shell/page-floating-footer";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { PageHeading } from "@/components/page-shell/page-heading";
import { PageLoading } from "@/components/page-shell/page-loading";
import { RefetchButton } from "@/components/page-shell/refetch-button";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
import { ThumbnailGalleryStandardFloatingFooter } from "@/components/thumbnail-gallery/thumbnail-gallery-floating-footer";
import { ThumbnailGalleryRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { useThumbnailGalleryModel } from "@/components/thumbnail-gallery/use-thumbnail-gallery-model";
import { useMostViewedFilesQuery } from "@/integrations/hydrus-api/queries/search";
import { MostViewedSettingsPopover } from "./-components/most-viewed-settings-popover";
import { useMostViewedSearchFooterAction } from "./-components/predefined-search-footer-action";
import type { FileLinkBuilder } from "@/components/thumbnail-gallery/thumbnail-gallery-item";

export const Route = createFileRoute("/_auth/(galleries)/most-viewed/")({
  component: RouteComponent,
});

const PAGE_TITLE = "Most viewed";

function RouteComponent() {
  const { data, isLoading, isFetching, isError, error } =
    useMostViewedFilesQuery();
  const queryClient = useQueryClient();
  const openSearchAction = useMostViewedSearchFooterAction();
  const fileIds = data?.file_ids ?? [];
  const reviewSource = { type: "predefinedSearch", key: "mostViewed" } as const;
  const gallery = useThumbnailGalleryModel({
    fileIds,
    hiddenFileViewData: data,
    reviewSource,
  });
  const { hiddenLabel, hiddenStatuses, visibleFileIds } = gallery.state;
  const showGallery =
    visibleFileIds.length > 0 ||
    (fileIds.length > 0 && hiddenStatuses.length > 0);

  // Link builder for contextual navigation
  const getFileLink: FileLinkBuilder = (fileId) =>
    linkOptions({
      to: "/most-viewed/$fileId",
      params: { fileId: String(fileId) },
    });

  const refetchButton = (
    <RefetchButton
      isFetching={isFetching}
      onRefetch={() =>
        queryClient.invalidateQueries({
          queryKey: ["searchFiles", "mostViewed"],
        })
      }
    />
  );

  if (isLoading) {
    return (
      <>
        <PageLoading title={PAGE_TITLE} />
        <PageHeaderActions>
          <MostViewedSettingsPopover />
        </PageHeaderActions>
        <PageFloatingFooter
          leftContent={refetchButton}
          actions={[openSearchAction]}
        />
      </>
    );
  }

  if (isError) {
    return (
      <>
        <>
          <PageHeading title={PAGE_TITLE} />
          <PageError
            error={error}
            fallbackMessage="An unknown error occurred while fetching most viewed files."
          />
        </>
        <PageHeaderActions>
          <MostViewedSettingsPopover />
        </PageHeaderActions>
        <PageFloatingFooter
          leftContent={refetchButton}
          actions={[openSearchAction]}
        />
      </>
    );
  }

  return (
    <>
      <>
        <PageHeading
          title={`Most viewed (${visibleFileIds.length} files${hiddenLabel ? `, ${hiddenLabel}` : ""})`}
        />
        {showGallery ? (
          <ThumbnailGalleryRoot model={gallery} infoMode="views">
            <ThumbnailGallery model={gallery} getFileLink={getFileLink} />
          </ThumbnailGalleryRoot>
        ) : (
          <EmptyState message="No files with view counts found." />
        )}
      </>
      <PageHeaderActions>
        <MostViewedSettingsPopover />
      </PageHeaderActions>
      <ThumbnailGalleryStandardFloatingFooter
        model={gallery}
        leftContent={refetchButton}
        actionsAfterStandard={[openSearchAction]}
      />
    </>
  );
}
