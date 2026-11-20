// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo } from "react";
import { useFileTagsDisplaySortMode } from "@/components/settings/file-tags-settings";
import { RightSidebarPortal } from "@/components/app-shell/right-sidebar-portal";
import { TagsSidebar } from "@/components/tag/tags-sidebar";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import { useFileTagsFilter } from "@/components/tag/file-tags-filter-context";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAfterPaintValue } from "@/hooks/use-after-paint-value";
import { useSidebarSide } from "@/stores/sidebar-store";
import { FileTagsSidebarSortControls } from "./file-tags-sidebar-sort-controls";
import { TagsSidebarSkeleton } from "./tags-sidebar-skeleton";
import { useDeferredFileTags } from "./use-deferred-file-tags";

interface FileTagsSidebarProps {
  fileId: number;
}

/**
 * Mounts the current file's tags into the app's right sidebar
 * (read-only).
 */
export function FileTagsSidebar({ fileId }: FileTagsSidebarProps) {
  const isMobile = useIsMobile();
  const { desktopOpen, mobileOpen } = useSidebarSide("right");
  const isVisible = mobileOpen || (!isMobile && desktopOpen);
  const deferredFileId = useAfterPaintValue(isVisible ? fileId : null);

  return (
    <RightSidebarPortal>
      {isVisible ? (
        <div
          className="contents"
          inert={deferredFileId !== fileId}
          aria-busy={deferredFileId !== fileId}
        >
          {deferredFileId === null ? (
            <TagsSidebarSkeleton />
          ) : (
            <FileTagsSidebarContent fileId={deferredFileId} />
          )}
        </div>
      ) : null}
    </RightSidebarPortal>
  );
}

const FileTagsSidebarContent = memo(function FileTagsSidebarContentBody({
  fileId,
}: FileTagsSidebarProps) {
  const { data: currentMetadata } = useGetSingleFileMetadata(fileId);
  const allTagsServiceId = useAllKnownTagsServiceQuery().data;
  const fileSortMode = useFileTagsDisplaySortMode();
  const { filterValue, setFilterValue } = useFileTagsFilter();

  const {
    tags,
    fileId: tagsFileId,
    isStale,
  } = useDeferredFileTags({
    metadata: currentMetadata,
    allTagsServiceId,
    sortMode: fileSortMode,
  });
  const itemsCount = tagsFileId === undefined ? 0 : 1;

  return (
    <div className="contents" inert={tagsFileId !== fileId} aria-busy={isStale}>
      <TagsSidebar
        tags={tags}
        itemsCount={itemsCount}
        title="File tags"
        showIndex={false}
        headerControls={<FileTagsSidebarSortControls />}
        searchValue={filterValue}
        onSearchChange={setFilterValue}
      />
    </div>
  );
});
