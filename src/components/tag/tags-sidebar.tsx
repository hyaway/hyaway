// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useVirtualizer } from "@tanstack/react-virtual";
import React, { memo, useDeferredValue, useMemo, useState } from "react";
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInput,
} from "@/components/ui-primitives/sidebar";
import { ScrollArea } from "@/components/ui-primitives/scroll-area";
import { Heading } from "@/components/ui-primitives/heading";
import { TagBadge } from "@/components/tag/tag-badge";
import { TagActionMenu, TagActionTrigger } from "@/components/tag/tag-actions";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import type { TagItem } from "@/lib/tag-sidebar-types";

/** Reconstruct the full display tag string from namespace + tag. */
function fullTag(item: TagItem): string {
  return item.namespace ? `${item.namespace}:${item.tag}` : item.tag;
}

export const TagsSidebar = memo(function TagsSidebarMemo({
  tags,
  itemsCount,
  title,
  showIndex,
  headerControls,
  searchValue,
  onSearchChange,
}: {
  tags: Array<TagItem>;
  itemsCount: number;
  title: string;
  showIndex: boolean;
  headerControls?: React.ReactNode;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
}) {
  const isMobile = useIsMobile();
  const [uncontrolledSearch, setUncontrolledSearch] = useState("");
  const search = searchValue ?? uncontrolledSearch;
  const setSearch = onSearchChange ?? setUncontrolledSearch;
  const deferredSearch = useDeferredValue(search);

  // Filter tags based on search
  const filteredTags = useMemo(() => {
    if (!deferredSearch.trim()) return tags;
    const searchLower = deferredSearch.toLowerCase();
    return tags.filter(
      (item) =>
        item.tag.toLowerCase().includes(searchLower) ||
        item.namespace.toLowerCase().includes(searchLower),
    );
  }, [tags, deferredSearch]);

  const parentRef = React.useRef<HTMLDivElement>(null);

  const rowVirtualizer = useVirtualizer({
    count: filteredTags.length,
    getItemKey: React.useCallback(
      (index: number) => fullTag(filteredTags[index]),
      [filteredTags],
    ),
    estimateSize: (i) => {
      const tag = filteredTags[i];
      const length = tag.namespace.length + tag.tag.length;
      return length > 14 ? 40 : 24;
    },
    overscan: 5,
    gap: 6,
    getScrollElement: () => parentRef.current,
  });

  // Cache virtual items
  const virtualItems = rowVirtualizer.getVirtualItems();
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const triggerRefs = React.useRef<Map<number, HTMLButtonElement>>(new Map());
  const pendingFocusRef = React.useRef<number | null>(null);
  const scrollOffset = rowVirtualizer.scrollOffset ?? 0;
  const viewportEnd = scrollOffset + (rowVirtualizer.scrollRect?.height ?? 0);
  const visibleIndices = virtualItems
    .filter((item) => item.end > scrollOffset && item.start < viewportEnd)
    .map((item) => item.index);
  const firstVisibleIndex =
    visibleIndices.length > 0
      ? visibleIndices[0]
      : (virtualItems[0]?.index ?? 0);
  const tabbableIndex =
    focusedIndex !== null && visibleIndices.includes(focusedIndex)
      ? focusedIndex
      : firstVisibleIndex;

  React.useEffect(() => {
    if (focusedIndex !== null && focusedIndex >= filteredTags.length) {
      setFocusedIndex(null);
    }
  }, [filteredTags.length, focusedIndex]);

  const setTriggerRef = React.useCallback(
    (element: HTMLButtonElement | null, index: number) => {
      if (element) {
        triggerRefs.current.set(index, element);
        if (pendingFocusRef.current === index) {
          pendingFocusRef.current = null;
          element.scrollIntoView({ block: "nearest", inline: "nearest" });
          element.focus({ preventScroll: true });
        }
      } else {
        triggerRefs.current.delete(index);
      }
    },
    [],
  );

  const focusTagAtIndex = React.useCallback(
    (nextIndex: number) => {
      if (filteredTags.length === 0) return;

      const boundedIndex = Math.max(
        0,
        Math.min(filteredTags.length - 1, nextIndex),
      );
      setFocusedIndex(boundedIndex);

      if (!visibleIndices.includes(boundedIndex)) {
        pendingFocusRef.current = boundedIndex;
        rowVirtualizer.scrollToIndex(boundedIndex, { align: "auto" });
        return;
      }

      const trigger = triggerRefs.current.get(boundedIndex);
      trigger?.scrollIntoView({ block: "nearest", inline: "nearest" });
      trigger?.focus({ preventScroll: true });
    },
    [filteredTags.length, rowVirtualizer, visibleIndices],
  );

  const handleTagKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      switch (event.key) {
        case "ArrowDown":
        case "ArrowRight":
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          focusTagAtIndex(index + 1);
          break;
        case "ArrowUp":
        case "ArrowLeft":
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          focusTagAtIndex(index - 1);
          break;
        case "Home":
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          focusTagAtIndex(0);
          break;
        case "End":
          event.preventDefault();
          event.stopPropagation();
          event.nativeEvent.stopImmediatePropagation();
          focusTagAtIndex(filteredTags.length - 1);
          break;
      }
    },
    [filteredTags.length, focusTagAtIndex],
  );

  return (
    <>
      <SidebarHeader className="gap-4 pt-4">
        <Heading level={3} className="text-lg font-semibold">
          {title}
        </Heading>
        <SidebarInput
          type="search"
          placeholder="Filter tags…"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          tabIndex={isMobile ? -1 : undefined}
        />
        {headerControls}
      </SidebarHeader>
      <SidebarContent className="min-h-0 flex-1 pe-1">
        <ScrollArea
          className="min-h-0 flex-1"
          viewportClassName="h-full max-h-svh pe-2.5"
          ref={parentRef}
        >
          <SidebarGroup>
            <TagActionMenu side={isMobile ? "bottom" : "left"}>
              <ol
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                }}
                className="relative"
              >
                {virtualItems.map((virtualRow) => {
                  const tagItem = filteredTags[virtualRow.index];
                  return (
                    <li
                      key={virtualRow.key}
                      ref={rowVirtualizer.measureElement}
                      data-index={virtualRow.index}
                      style={{
                        transform: `translateY(${virtualRow.start}px)`,
                      }}
                      className="absolute top-0 left-0 w-full"
                    >
                      <div className="flex min-w-0 flex-row flex-nowrap items-center justify-start gap-1 font-mono">
                        {showIndex && (
                          <span
                            aria-hidden="true"
                            className="text-muted-foreground shrink-0 text-right tabular-nums"
                          >
                            {virtualRow.index + 1}.
                          </span>
                        )}
                        <TagActionTrigger
                          tag={fullTag(tagItem)}
                          className="max-w-full min-w-0 text-left"
                          tabIndex={virtualRow.index === tabbableIndex ? 0 : -1}
                          triggerRef={(element) =>
                            setTriggerRef(element, virtualRow.index)
                          }
                          onFocus={() => setFocusedIndex(virtualRow.index)}
                          onKeyDownCapture={(event) =>
                            handleTagKeyDown(event, virtualRow.index)
                          }
                        >
                          <TagRowBadge
                            tagItem={tagItem}
                            showCount={itemsCount > 1}
                          />
                        </TagActionTrigger>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </TagActionMenu>
          </SidebarGroup>
        </ScrollArea>
      </SidebarContent>
      <SidebarFooter>
        <span className="text-muted-foreground text-sm">
          {deferredSearch.trim()
            ? `${filteredTags.length} of ${tags.length} tags`
            : itemsCount === 1
              ? `${tags.length} tags`
              : `${tags.length} unique tags for ${itemsCount} loaded files`}
        </span>
      </SidebarFooter>
    </>
  );
});

// Row badge component - stable props enable compiler memoization
const TagRowBadge = memo(function TagRowBadgeMemo({
  tagItem,
  showCount,
}: {
  tagItem: TagItem;
  showCount: boolean;
}) {
  return (
    <TagBadge
      tag={tagItem.tag}
      namespace={tagItem.namespace}
      className="h-auto min-h-6 shrink flex-wrap items-center justify-start gap-y-0.5 overflow-visible px-2 py-1.5 text-left break-normal wrap-anywhere whitespace-normal"
      labelClassName={cn("min-w-[5ch] flex-1 basis-0 wrap-anywhere")}
    >
      {showCount && (
        <TagBadge.Count className="h-5">{tagItem.count}</TagBadge.Count>
      )}
    </TagBadge>
  );
});
