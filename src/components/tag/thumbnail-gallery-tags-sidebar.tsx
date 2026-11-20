// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useMemo, useState } from "react";
import {
  ThumbnailGalleryTagsSidebarSortControls,
  useThumbnailGalleryTagsSidebarSortMode,
} from "@/components/tag/thumbnail-gallery-tags-sidebar-sort-controls";
import { TagsSidebar } from "@/components/tag/tags-sidebar";
import { TagsSidebarSkeleton } from "@/components/tag/tags-sidebar-skeleton";
import { useAfterPaintValue } from "@/hooks/use-after-paint-value";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import { createTagItems } from "@/lib/tag-sidebar-items";
import { sortTagItems } from "@/lib/tag-sidebar-sort";
import { useSidebarSide } from "@/stores/sidebar-store";
import type { TagItem } from "@/lib/tag-sidebar-types";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

interface ThumbnailGalleryTagsSidebarProps {
  items: Array<FileMetadata>;
  title?: string;
  showIndex?: boolean;
}

export const ThumbnailGalleryTagsSidebar = memo(
  function ThumbnailGalleryTagsSidebarMemo(
    props: ThumbnailGalleryTagsSidebarProps,
  ) {
    const isMobile = useIsMobile();
    const { desktopOpen, mobileOpen } = useSidebarSide("right");
    const [searchValue, setSearchValue] = useState("");

    if (!mobileOpen && (isMobile || !desktopOpen)) return null;

    return (
      <ThumbnailGalleryTagsSidebarContent
        {...props}
        searchValue={searchValue}
        onSearchChange={setSearchValue}
      />
    );
  },
);

function ThumbnailGalleryTagsSidebarContent({
  items,
  title = "Tags",
  showIndex = true,
  searchValue,
  onSearchChange,
}: ThumbnailGalleryTagsSidebarProps & {
  searchValue: string;
  onSearchChange: (value: string) => void;
}) {
  const allTagsServiceId = useAllKnownTagsServiceQuery().data;
  const sortMode = useThumbnailGalleryTagsSidebarSortMode();
  const source = useMemo(
    () => ({ items, allTagsServiceId, sortMode }),
    [items, allTagsServiceId, sortMode],
  );
  const deferredSource = useAfterPaintValue(source);
  const tags = useMemo((): Array<TagItem> => {
    if (!deferredSource) return [];
    const result = createTagItems(
      deferredSource.items,
      deferredSource.allTagsServiceId,
    );
    return sortTagItems(result, deferredSource.sortMode);
  }, [deferredSource]);

  if (!deferredSource) return <TagsSidebarSkeleton />;

  return (
    <div className="contents" aria-busy={deferredSource !== source}>
      <TagsSidebar
        tags={tags}
        itemsCount={deferredSource.items.length}
        title={title}
        showIndex={showIndex}
        headerControls={<ThumbnailGalleryTagsSidebarSortControls />}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
