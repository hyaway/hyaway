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
import {
  ThumbnailGalleryFloatingFooter,
  ThumbnailGalleryStandardFloatingFooter,
} from "@/components/thumbnail-gallery/thumbnail-gallery-floating-footer";
import { ThumbnailGallery } from "@/components/thumbnail-gallery/thumbnail-gallery";
import { ThumbnailGalleryRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { useThumbnailGalleryModel } from "@/components/thumbnail-gallery/use-thumbnail-gallery-model";
import { useRecentlyInboxedFilesQuery } from "@/integrations/hydrus-api/queries/search";
import { RecentFilesSettingsPopover } from "./-components/recent-files-settings-popover";
import { useRecentlyInboxedSearchFooterAction } from "./-components/predefined-search-footer-action";
import type { FileLinkBuilder } from "@/components/thumbnail-gallery/thumbnail-gallery-item";

export const Route = createFileRoute("/_auth/(galleries)/recently-inboxed/")({
  component: RouteComponent,
});

const PAGE_TITLE = "Recently inboxed";

function RouteComponent() {
  const { data, isLoading, isFetching, isError, error } =
    useRecentlyInboxedFilesQuery();
  const queryClient = useQueryClient();

  const fileIds = data?.file_ids ?? [];
  const reviewSource = {
    type: "predefinedSearch",
    key: "recentlyInboxed",
  } as const;
  const gallery = useThumbnailGalleryModel({
    fileIds,
    hiddenFileViewData: data,
    reviewSource,
  });
  const { hiddenLabel, hiddenStatuses, visibleFileIds } = gallery.state;
  const hasFiles =
    visibleFileIds.length > 0 ||
    (fileIds.length > 0 && hiddenStatuses.length > 0);
  const openSearchAction = useRecentlyInboxedSearchFooterAction();

  // Link builder for contextual navigation
  const getFileLink: FileLinkBuilder = (fileId) =>
    linkOptions({
      to: "/recently-inboxed/$fileId",
      params: { fileId: String(fileId) },
    });

  const refetchButton = (
    <RefetchButton
      isFetching={isFetching}
      onRefetch={() =>
        queryClient.invalidateQueries({
          queryKey: ["searchFiles", "recentlyInboxed"],
        })
      }
    />
  );

  if (isLoading) {
    return (
      <>
        <PageLoading title={PAGE_TITLE} />
        <PageHeaderActions>
          <RecentFilesSettingsPopover />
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
            fallbackMessage="An unknown error occurred while fetching recently inboxed files."
          />
        </>
        <PageHeaderActions>
          <RecentFilesSettingsPopover />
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
          title={`Recently inboxed (${visibleFileIds.length} files${hiddenLabel ? `, ${hiddenLabel}` : ""})`}
        />
        {hasFiles ? (
          <ThumbnailGalleryRoot model={gallery}>
            <ThumbnailGallery model={gallery} getFileLink={getFileLink} />
            <ThumbnailGalleryFloatingFooter
              model={gallery}
              leftContent={refetchButton}
              actionsAfterStandard={[openSearchAction]}
            />
          </ThumbnailGalleryRoot>
        ) : (
          <EmptyState message="No recently inboxed files found." />
        )}
      </>
      <PageHeaderActions>
        <RecentFilesSettingsPopover
          filterViewKey={gallery.meta.filterViewKey}
        />
      </PageHeaderActions>
      {!hasFiles && (
        <ThumbnailGalleryStandardFloatingFooter
          model={gallery}
          leftContent={refetchButton}
          actionsAfterStandard={[openSearchAction]}
        />
      )}
    </>
  );
}
