// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useDeferredValue, useMemo } from "react";

import { SectionHeading } from "@/components/page-shell/section-heading";
import { Input } from "@/components/ui-primitives/input";
import { Skeleton } from "@/components/ui-primitives/skeleton";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import { TagActionBadge } from "@/components/tag/tag-badge";
import { TagActionMenu, isSystemTag } from "@/components/tag/tag-actions";
import { useFileTagsFilter } from "@/components/tag/file-tags-filter-context";
import { useRovingTagActionTriggers } from "@/components/tag/tag-list-focus";
import { useFileTagsDisplaySortMode } from "@/components/settings/file-tags-settings";
import { cn } from "@/lib/utils";
import { useDeferredFileTags } from "./use-deferred-file-tags";
import type { TagItem } from "@/lib/tag-sidebar-types";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";

function fullTag(item: TagItem): string {
  return item.namespace ? `${item.namespace}:${item.tag}` : item.tag;
}

export function InlineTagsList({ data }: { data: FileMetadata }) {
  const allTagsServiceId = useAllKnownTagsServiceQuery().data;
  const fileSortMode = useFileTagsDisplaySortMode();
  const { filterValue, setFilterValue } = useFileTagsFilter();
  const deferredSearch = useDeferredValue(filterValue);

  const {
    tags: tagItems,
    fileId: tagsFileId,
    isStale,
  } = useDeferredFileTags({
    metadata: data,
    allTagsServiceId,
    sortMode: fileSortMode,
  });
  const tags = useMemo(() => tagItems.map(fullTag), [tagItems]);

  const filteredTagsSet = useMemo(() => {
    if (!deferredSearch.trim()) return null;
    const searchLower = deferredSearch.toLowerCase();
    return new Set(
      tags.filter((tag) => tag.toLowerCase().includes(searchLower)),
    );
  }, [tags, deferredSearch]);

  const filteredCount = filteredTagsSet?.size ?? tags.length;
  const enabledTagIndices = useMemo(
    () =>
      tags.flatMap((tag, index) => {
        const isVisible = !filteredTagsSet || filteredTagsSet.has(tag);
        return isVisible && !isSystemTag(tag) ? [index] : [];
      }),
    [filteredTagsSet, tags],
  );
  const rovingTriggers = useRovingTagActionTriggers({
    itemCount: tags.length,
    enabledIndices: enabledTagIndices,
  });

  if (tags.length === 0) {
    return (
      <p
        className="text-muted-foreground text-sm"
        role={isStale ? "status" : undefined}
      >
        {isStale ? "Loading tags…" : "No tags for this file."}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <SectionHeading
        title={
          deferredSearch.trim()
            ? `Tags (${filteredCount} of ${tags.length})`
            : `Tags (${tags.length})`
        }
        right={
          <Input
            type="search"
            placeholder="Filter tags…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            className="w-48 text-sm"
          />
        }
      />
      <TagActionMenu>
        <div
          className="flex flex-wrap gap-0.5"
          inert={tagsFileId !== data.file_id}
          aria-busy={isStale}
        >
          {tags.map((tag, index) => {
            const isVisible = !filteredTagsSet || filteredTagsSet.has(tag);
            return (
              <TagActionBadge
                key={tag}
                displayTag={tag}
                className={cn(
                  "transition-opacity",
                  !isVisible && "pointer-events-none opacity-10",
                )}
                size="compact-mobile-wrap"
                triggerProps={rovingTriggers.getTriggerProps(index)}
              />
            );
          })}
        </div>
      </TagActionMenu>
    </div>
  );
}

export function InlineTagsListSkeleton({
  tagCount = 8,
  heading,
}: {
  tagCount?: number;
  heading?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4">
      {heading ?? <SectionHeading title="Tags" />}
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: tagCount }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-6 rounded-4xl"
            style={{ width: `${60 + ((i * 17) % 60)}px` }}
          />
        ))}
      </div>
    </div>
  );
}
