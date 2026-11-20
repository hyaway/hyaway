// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Fragment } from "react";
import { formatRelativeTimeCompact } from "@/lib/format-utils";
import { isSearchHidden } from "@/lib/search-entry-utils";
import {
  useDeleteHiddenSearchesAfterMs,
  useHideUnpinnedSearchesAfterMs,
} from "@/stores/search-settings-store";
import type { SearchQueryEntry } from "@/stores/search-defaults";

const timestampFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "full",
  timeStyle: "long",
});

export function SearchEntryDates({
  entry,
}: {
  entry: Pick<
    SearchQueryEntry,
    "createdAt" | "lastOpenedAt" | "modifiedAt" | "pinned"
  >;
}) {
  const hideAfterMs = useHideUnpinnedSearchesAfterMs();
  const deleteAfterMs = useDeleteHiddenSearchesAfterMs();
  const dates: Array<{ label: string; timestamp: number | null }> = [
    { label: "Created", timestamp: entry.createdAt },
    { label: "Last opened", timestamp: entry.lastOpenedAt },
    { label: "Last edited", timestamp: entry.modifiedAt },
  ];

  const now = Date.now();
  if (
    hideAfterMs !== null &&
    deleteAfterMs !== null &&
    isSearchHidden(entry, hideAfterMs, now)
  ) {
    const deleteAt =
      Math.max(entry.lastOpenedAt, entry.modifiedAt) +
      hideAfterMs +
      deleteAfterMs;
    dates.push({
      label: "Will delete",
      timestamp: deleteAt <= now ? null : deleteAt,
    });
  }

  return (
    <dl
      aria-label="Search dates"
      className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 px-3.5 py-2 text-xs"
    >
      {dates.map(({ label, timestamp }) => (
        <Fragment key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right tabular-nums">
            {timestamp === null ? (
              "Soon"
            ) : (
              <time
                dateTime={new Date(timestamp).toISOString()}
                aria-label={timestampFormatter.format(timestamp)}
              >
                {formatRelativeTimeCompact(timestamp)}
              </time>
            )}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}
