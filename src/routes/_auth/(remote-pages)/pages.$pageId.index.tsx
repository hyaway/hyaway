// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  createFileRoute,
  linkOptions,
  useNavigate,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconFocusCentered,
  IconRefreshDot,
  IconTrash,
} from "@tabler/icons-react";
import { useEffect } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/page-shell/empty-state";
import { PageError } from "@/components/page-shell/page-error";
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
import { ThumbnailGalleryDisplaySettingsPopover } from "@/components/thumbnail-gallery/thumbnail-gallery-display-settings-popover";
import { useThumbnailGalleryModel } from "@/components/thumbnail-gallery/use-thumbnail-gallery-model";
import {
  MIN_CLOSE_PAGE_CLIENT_API_VERSION,
  PageState,
  Permission,
} from "@/integrations/hydrus-api/models";
import { useApiVersionQuery } from "@/integrations/hydrus-api/queries/access";
import {
  useClosePageMutation,
  useFocusPageMutation,
  useGetPageInfoQuery,
  useRefreshPageMutation,
} from "@/integrations/hydrus-api/queries/manage-pages";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useLatestOpenedPageActions } from "@/stores/latest-opened-page-store";
import { useResolvedPage } from "./-hooks/use-resolved-page";
import { PageGroupPathForPage } from "./-components/page-group-path";
import type { FileLinkBuilder } from "@/components/thumbnail-gallery/thumbnail-gallery-item";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";

const PAGE_STATE_LABELS: Partial<Record<PageState, string>> = {
  [PageState.INITIALIZING]: "Initializing",
  [PageState.SEARCHING_LOADING]: "Searching",
};

export const Route = createFileRoute("/_auth/(remote-pages)/pages/$pageId/")({
  component: RouteComponent,
});

function RouteComponent() {
  const { pageId } = Route.useParams();
  const resolved = useResolvedPage({ pageId });

  if (resolved.status === "loading") {
    return (
      <>
        <PageLoading title={`Page: ${pageId.slice(0, 8)}…`} />
        <PageHeaderActions>
          <ThumbnailGalleryDisplaySettingsPopover />
        </PageHeaderActions>
      </>
    );
  }

  if (resolved.status === "not-found") {
    return (
      <>
        <PageHeading title="Page not found" />
        <EmptyState
          message={`No page found matching "${pageId}". The page may have been closed or Hydrus was restarted.`}
        />
      </>
    );
  }

  return (
    <PageContent
      resolvedPageKey={resolved.page.page_key}
      resolvedPageName={resolved.page.name}
      resolvedPageSlug={resolved.page.slug}
    />
  );
}

function PageContent({
  resolvedPageKey,
  resolvedPageName,
  resolvedPageSlug,
}: {
  resolvedPageKey: string;
  resolvedPageName: string;
  resolvedPageSlug: string;
}) {
  const { data, isLoading, isFetching, isError, error } = useGetPageInfoQuery(
    resolvedPageKey,
    true,
  );
  const refreshPageMutation = useRefreshPageMutation();
  const focusPageMutation = useFocusPageMutation();
  const closePageMutation = useClosePageMutation();
  const apiVersionQuery = useApiVersionQuery();
  const permissions = usePermissions();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setLatestOpenedPage } = useLatestOpenedPageActions();
  const pagePath = (
    <PageGroupPathForPage
      pageKey={resolvedPageKey}
      size="sidebar"
      linkSegmentsToPagesSearch
    />
  );

  // Get file IDs for review queue
  const fileIds = data?.page_info.media.hash_ids ?? [];
  const reviewSource = {
    type: "remotePage",
    pageKey: resolvedPageKey,
  } as const;
  const gallery = useThumbnailGalleryModel({
    fileIds,
    hiddenFileViewData: data,
    reviewSource,
  });
  const { hiddenLabel, visibleFileIds } = gallery.state;

  useEffect(() => {
    setLatestOpenedPage({
      pageKey: resolvedPageKey,
      pageSlug: resolvedPageSlug,
      pageName: resolvedPageName,
    });
  }, [
    resolvedPageKey,
    resolvedPageName,
    resolvedPageSlug,
    setLatestOpenedPage,
  ]);

  // Determine if page is in a loading/initializing state
  const pageState = data?.page_info.page_state;
  const isInitializing =
    pageState === PageState.INITIALIZING ||
    pageState === PageState.SEARCHING_LOADING;
  const initializingLabel = pageState
    ? PAGE_STATE_LABELS[pageState]
    : undefined;

  // Link builder for contextual navigation - use slug for prettier URLs
  const getFileLink: FileLinkBuilder = (fileId) =>
    linkOptions({
      to: "/pages/$pageId/$fileId",
      params: { pageId: resolvedPageSlug, fileId: String(fileId) },
    });

  const refetchButton = (
    <RefetchButton
      isFetching={isFetching || isInitializing}
      label={initializingLabel}
      onRefetch={() =>
        queryClient.invalidateQueries({
          queryKey: ["getPageInfo", resolvedPageKey],
        })
      }
    />
  );

  const handleClosePage = () => {
    closePageMutation.mutate(resolvedPageKey, {
      onSuccess: () => {
        toast.success("Hydrus page closed", {
          description: resolvedPageName,
        });
        void navigate({ to: "/pages", replace: true });
      },
      onError: (closeError) => {
        toast.error("Failed to close Hydrus page", {
          description:
            closeError instanceof Error ? closeError.message : "Unknown error",
        });
      },
    });
  };

  const canClosePageWithClientApi =
    (apiVersionQuery.data?.version ?? 0) >= MIN_CLOSE_PAGE_CLIENT_API_VERSION;
  const canManagePages = permissions.hasPermission(Permission.MANAGE_PAGES);
  const closePageDisabledTitle = !canClosePageWithClientApi
    ? "Requires Hydrus v696"
    : !permissions.isFetched
      ? "Checking Hydrus permissions."
      : !canManagePages
        ? "Requires Manage pages permission."
        : undefined;
  const closePageDisabled =
    closePageMutation.isPending ||
    !canClosePageWithClientApi ||
    !permissions.isFetched ||
    !canManagePages;

  const routeActions: Array<FloatingFooterAction> = [
    {
      id: "refresh-remote",
      label: "Refresh remote",
      icon: IconRefreshDot,
      onClick: () => refreshPageMutation.mutate(resolvedPageKey),
      isPending: refreshPageMutation.isPending,
      overflowOnly: true,
    },
    {
      id: "focus-remote",
      label: "Focus remote",
      icon: IconFocusCentered,
      onClick: () => focusPageMutation.mutate(resolvedPageKey),
      isPending: focusPageMutation.isPending,
      overflowOnly: true,
    },
    {
      id: "close-remote",
      label: "Close page",
      icon: IconTrash,
      onClick: handleClosePage,
      isPending: closePageMutation.isPending,
      disabled: closePageDisabled,
      title: closePageDisabledTitle,
      variant: "destructive",
      overflowOnly: true,
    },
  ];
  if (isLoading || isInitializing) {
    const title = `Page: ${resolvedPageName}`;
    return (
      <>
        <PageLoading title={title} eyebrow={pagePath} />
        <PageHeaderActions>
          <ThumbnailGalleryDisplaySettingsPopover />
        </PageHeaderActions>
        <ThumbnailGalleryStandardFloatingFooter
          model={gallery}
          leftContent={refetchButton}
          actionsBeforeStandard={routeActions}
        />
      </>
    );
  }

  if (isError) {
    return (
      <>
        <>
          <PageHeading title={`Page: ${resolvedPageName}`} eyebrow={pagePath} />
          <PageError
            error={error}
            fallbackMessage="An unknown error occurred while fetching pages."
          />
        </>
        <PageHeaderActions>
          <ThumbnailGalleryDisplaySettingsPopover />
        </PageHeaderActions>
        <ThumbnailGalleryStandardFloatingFooter
          model={gallery}
          leftContent={refetchButton}
          actionsBeforeStandard={routeActions}
        />
      </>
    );
  }

  return (
    <>
      <>
        <PageHeading
          title={`Page: ${data?.page_info.name} (${visibleFileIds.length} files${hiddenLabel ? `, ${hiddenLabel}` : ""})`}
          eyebrow={pagePath}
        />
        {data?.page_info.media ? (
          <ThumbnailGalleryRoot model={gallery}>
            <ThumbnailGallery model={gallery} getFileLink={getFileLink} />
            <ThumbnailGalleryFloatingFooter
              model={gallery}
              leftContent={refetchButton}
              actionsBeforeStandard={routeActions}
            />
          </ThumbnailGalleryRoot>
        ) : (
          <p>This page has no media.</p>
        )}
      </>
      <PageHeaderActions>
        <ThumbnailGalleryDisplaySettingsPopover
          filterViewKey={gallery.meta.filterViewKey}
        />
      </PageHeaderActions>
      {!data?.page_info.media && (
        <ThumbnailGalleryStandardFloatingFooter
          model={gallery}
          leftContent={refetchButton}
          actionsBeforeStandard={routeActions}
        />
      )}
    </>
  );
}
