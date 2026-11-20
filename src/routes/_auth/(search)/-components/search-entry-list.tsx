// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useRef } from "react";
import { SearchEntryCard } from "./search-entry-card";

export function SearchEntryList({ searchKeys }: { searchKeys: Array<string> }) {
  const listRef = useRef<HTMLDivElement>(null);
  const getItemKey = useCallback(
    (index: number) => searchKeys[index] ?? index,
    [searchKeys],
  );

  const rowVirtualizer = useWindowVirtualizer({
    count: searchKeys.length,
    getItemKey,
    estimateSize: () => 148,
    overscan: 4,
    gap: 8,
    scrollMargin: listRef.current?.offsetTop ?? 0,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  if (searchKeys.length === 0) {
    return null;
  }

  return (
    <div ref={listRef} className="relative w-full">
      <div
        style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
        className="relative w-full"
      >
        {virtualItems.map((virtualRow) => {
          const searchId = searchKeys[virtualRow.index];

          return (
            <div
              key={searchId}
              ref={rowVirtualizer.measureElement}
              data-index={virtualRow.index}
              className="absolute top-0 left-0 w-full"
              style={{
                transform: `translateY(${virtualRow.start - rowVirtualizer.options.scrollMargin}px)`,
              }}
            >
              <SearchEntryCard searchId={searchId} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
