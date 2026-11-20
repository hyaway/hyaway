// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconTrashX } from "@tabler/icons-react";
import { Button } from "@/components/ui-primitives/button";
import { isSearchHidden } from "@/lib/search-entry-utils";
import {
  useExistingSearchQueryEntries,
  useOtherSearchKeys,
  useSearchQueriesActions,
  useSearchQueryCount,
} from "@/stores/search-queries-store";
import { useHideUnpinnedSearchesAfterMs } from "@/stores/search-settings-store";
import { SettingsSubheading } from "./settings-ui";

export const SEARCH_DELETION_SETTINGS_TITLE = "Delete searches";

export function SearchDeletionSettings() {
  const queryCount = useSearchQueryCount();
  const unpinnedKeys = useOtherSearchKeys();
  const entries = useExistingSearchQueryEntries(unpinnedKeys);
  const hideAfterMs = useHideUnpinnedSearchesAfterMs();
  const {
    deleteHiddenSearches,
    deleteUnpinnedSearches,
    deleteAllSavedSearches,
  } = useSearchQueriesActions();
  const now = Date.now();
  const hiddenCount = unpinnedKeys.filter((key) => {
    const entry = entries[key];
    return entry && isSearchHidden(entry, hideAfterMs, now);
  }).length;
  const actions = [
    {
      label: "Hidden searches",
      count: hiddenCount,
      onDelete: deleteHiddenSearches,
    },
    {
      label: "Unpinned searches",
      count: unpinnedKeys.length,
      onDelete: deleteUnpinnedSearches,
    },
    {
      label: "All saved searches",
      count: queryCount,
      onDelete: deleteAllSavedSearches,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <SettingsSubheading>{SEARCH_DELETION_SETTINGS_TITLE}</SettingsSubheading>
      {actions.map(({ label, count, onDelete }) => (
        <div key={label} className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{label}</span>
            <span className="text-muted-foreground text-xs">
              {count} {count === 1 ? "search" : "searches"}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            aria-label={`Delete ${label.toLowerCase()}`}
            onClick={onDelete}
            disabled={count === 0}
          >
            <IconTrashX data-icon="inline-start" />
            Delete
          </Button>
        </div>
      ))}
    </div>
  );
}
