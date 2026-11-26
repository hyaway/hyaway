// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { RightSidebarPortal } from "@/components/app-shell/right-sidebar-portal";
import { PageFloatingFooter } from "@/components/page-shell/page-floating-footer";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { SectionHeading } from "@/components/page-shell/section-heading";
import { Separator } from "@/components/ui-primitives/separator";
import { Skeleton } from "@/components/ui-primitives/skeleton";
import { InlineTagsListSkeleton } from "@/components/tag/inline-tags-list";
import { TagsSidebarSkeleton } from "@/components/tag/tags-sidebar-skeleton";
import { LOADING_ACTIONS } from "@/hooks/use-file-actions";
import { MetadataListSkeleton } from "./metadata-list";
import { FileViewerSkeleton } from "./file-viewer-skeleton";
import { FileViewerSettingsPopover } from "./file-viewer-settings-popover";
import { FileStatusBadgesSkeleton } from "./file-status-badges";
import { FilePageHeader } from "./file-page-header";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";

export interface FileDetailSkeletonProps {
  fileId: number;
  /** Navigation actions to show during loading (e.g., prev/next) */
  prependActions?: Array<FloatingFooterAction>;
  hasImageNavigation?: boolean;
}

export function FileDetailSkeleton({
  fileId,
  prependActions,
  hasImageNavigation = false,
}: FileDetailSkeletonProps) {
  return (
    <>
      <RightSidebarPortal>
        <TagsSidebarSkeleton />
      </RightSidebarPortal>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-12 sm:pb-16">
        <div className="relative -mx-4 sm:-mx-6">
          <FileViewerSkeleton hasNavigation={hasImageNavigation} />
        </div>
        <FilePageHeader fileId={fileId} />
        <FileDetailMetadataSkeleton />
      </div>
      <PageHeaderActions>
        <FileViewerSettingsPopover />
      </PageHeaderActions>
      <PageFloatingFooter
        actions={[...(prependActions ?? []), ...LOADING_ACTIONS]}
      />
    </>
  );
}

export function FileDetailMetadataSkeleton() {
  return (
    <>
      <Separator className="my-2" />
      <div className="flex items-center justify-between gap-2">
        <FileStatusBadgesSkeleton />
      </div>
      <Separator className="my-2" />
      <div className="@container flex flex-col gap-2">
        <SectionHeading title="File metadata" />
        <div className="grid gap-2 @lg:grid-cols-2">
          <MetadataListSkeleton rows={5} />
          <MetadataListSkeleton rows={5} />
        </div>
      </div>
      <Separator className="my-2" />
      <div className="flex flex-col gap-4">
        <SectionHeading title="Ratings" />
        <Skeleton className="h-18 rounded-lg border" />
      </div>
      <Separator className="my-2" />
      <div className="flex flex-col gap-4">
        <SectionHeading title="Notes" />
        <Skeleton className="h-24 rounded-sm" />
      </div>
      <Separator className="my-2" />
      <div className="@container flex flex-col gap-2">
        <SectionHeading title="Viewing statistics" />
        <Skeleton className="h-18 rounded-sm" />
      </div>
      <Separator className="my-2" />
      <InlineTagsListSkeleton />
    </>
  );
}
