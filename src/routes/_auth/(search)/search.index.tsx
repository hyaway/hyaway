// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconChevronRight,
  IconInfoCircle,
  IconPinned,
  IconSearch,
} from "@tabler/icons-react";
import {
  createFileRoute,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useCallback, useEffect, useMemo } from "react";
import { isSearchHidden } from "@/lib/search-entry-utils";
import { SavedSearchSortSelect } from "@/components/settings/saved-search-sort-select";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { PageHeading } from "@/components/page-shell/page-heading";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui-primitives/alert";
import { Button } from "@/components/ui-primitives/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui-primitives/collapsible";
import {
  nextDraftName,
  useExistingSearchQueryEntries,
  useOtherSearchKeys,
  usePinnedSearchKeys,
  useSearchQueriesActions,
} from "@/stores/search-queries-store";
import {
  useHideUnpinnedSearchesAfterMs,
  useSavedSearchSort,
  useSearchSettingsActions,
} from "@/stores/search-settings-store";
import { Separator } from "@/components/ui-primitives/separator";
import { SearchIndexSettingsPopover } from "./-components/search-index-settings-popover";
import { SearchEntryList } from "./-components/search-entry-list";
import { QuickTagSearch } from "./-components/quick-tag-search";
import type { SavedSearchSort } from "@/stores/search-settings-store";

export const Route = createFileRoute("/_auth/(search)/search/")({
  component: SearchIndex,
});

function SearchIndex() {
  const pinnedSearchKeys = usePinnedSearchKeys();
  const allOtherSearchKeys = useOtherSearchKeys();
  const otherEntries = useExistingSearchQueryEntries(allOtherSearchKeys);
  const hideAfterMs = useHideUnpinnedSearchesAfterMs();
  const { otherSearchKeys, hiddenSearchKeys } = useMemo(() => {
    const visible: Array<string> = [];
    const hidden: Array<string> = [];
    const now = Date.now();
    for (const key of allOtherSearchKeys) {
      const entry = otherEntries[key];
      const isHidden = entry && isSearchHidden(entry, hideAfterMs, now);
      (isHidden ? hidden : visible).push(key);
    }
    return { otherSearchKeys: visible, hiddenSearchKeys: hidden };
  }, [allOtherSearchKeys, otherEntries, hideAfterMs]);
  const searchKeys = useMemo(
    () => [...pinnedSearchKeys, ...otherSearchKeys],
    [pinnedSearchKeys, otherSearchKeys],
  );
  const navigate = useNavigate();
  const router = useRouter();
  const preloadSearchRoute = useCallback(() => {
    void router.preloadRoute({
      to: "/search/$searchId",
      params: { searchId: "__preload__" },
    });
  }, [router]);

  useEffect(() => {
    const id = window.requestIdleCallback(preloadSearchRoute);
    return () => window.cancelIdleCallback(id);
  }, [preloadSearchRoute]);
  const { createSearchEntry, createOrReuseSearchFromTag } =
    useSearchQueriesActions();
  const savedSearchSort = useSavedSearchSort();
  const { setSavedSearchSort } = useSearchSettingsActions();

  const handleAddNew = useCallback(() => {
    const displayName = nextDraftName();
    const searchId = createSearchEntry(displayName);
    navigate({ to: "/search/$searchId", params: { searchId } });
  }, [createSearchEntry, navigate]);

  const handleQuickSearch = useCallback(
    (tag: string) => {
      const trimmed = tag.trim();
      if (!trimmed) {
        handleAddNew();
        return;
      }
      const searchId = createOrReuseSearchFromTag(trimmed);
      navigate({ to: "/search/$searchId", params: { searchId } });
    },
    [createOrReuseSearchFromTag, navigate, handleAddNew],
  );

  return (
    <>
      <PageHeading title="Search" />
      <div className="flex flex-col gap-3 pt-2 sm:gap-4">
        <QuickTagSearch onSearch={handleQuickSearch} />
        <Separator />
        {searchKeys.length + hiddenSearchKeys.length > 0 && (
          <SavedSearchHeader
            count={searchKeys.length + hiddenSearchKeys.length}
            pinnedCount={pinnedSearchKeys.length}
            sort={savedSearchSort}
            onSortChange={setSavedSearchSort}
          />
        )}
        <SearchEntryList searchKeys={searchKeys} />
        {hiddenSearchKeys.length > 0 && (
          <Collapsible>
            <h2>
              <CollapsibleTrigger
                render={
                  <Button
                    variant="ghost"
                    className="group w-full justify-start"
                  />
                }
              >
                <IconChevronRight
                  aria-hidden="true"
                  className="size-4 group-aria-expanded:rotate-90"
                />
                Hidden searches ({hiddenSearchKeys.length})
              </CollapsibleTrigger>
            </h2>
            <CollapsibleContent>
              <SearchEntryList searchKeys={hiddenSearchKeys} />
            </CollapsibleContent>
          </Collapsible>
        )}
        {searchKeys.length > 0 && (
          <>
            <Separator />
            <Alert>
              <IconInfoCircle />
              <AlertTitle>Viewing a saved search often?</AlertTitle>
              <AlertDescription>
                Creating a matching page in Hydrus will make it load much
                faster.
                <br />
                <br />
                Use "Save as page" to create one in default location, or "Save
                as page in…" to choose where to save it.
              </AlertDescription>
            </Alert>
          </>
        )}
      </div>
      <PageHeaderActions>
        <SearchIndexSettingsPopover />
      </PageHeaderActions>
    </>
  );
}

function SavedSearchHeader({
  count,
  pinnedCount,
  sort,
  onSortChange,
}: {
  count: number;
  pinnedCount: number;
  sort: SavedSearchSort;
  onSortChange: (sort: SavedSearchSort) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 gap-1">
        <h2 className="text-base/6 font-semibold">Saved searches</h2>
        {count > 0 && (
          <span className="text-muted-foreground text-sm/5">
            <IconSearch className="inline size-4" />
            {count}{" "}
          </span>
        )}
        {pinnedCount > 0 && (
          <span className="text-muted-foreground text-sm/5">
            <IconPinned className="inline size-4" />
            {pinnedCount}
          </span>
        )}
      </div>
      <SavedSearchSortSelect
        ariaLabel="Sort saved searches"
        value={sort}
        onValueChange={onSortChange}
      />
    </div>
  );
}
