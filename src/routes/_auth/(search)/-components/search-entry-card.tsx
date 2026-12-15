// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconCopy,
  IconDots,
  IconEdit,
  IconPin,
  IconPinned,
  IconPinnedOff,
  IconTrash,
} from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Fragment, useCallback, useMemo, useRef, useState } from "react";
import { copySearchCache } from "@/lib/search-entry-utils";
import { getThemeAdjustedColorFromHex } from "@/lib/color-utils";
import { OverflowActionItem } from "@/components/page-shell/page-floating-footer";
import { SearchTagList } from "@/components/tag/tag-badge";
import { Badge } from "@/components/ui-primitives/badge";
import { Button } from "@/components/ui-primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { Input } from "@/components/ui-primitives/input";
import {
  useSearchDisplayName,
  useSearchPinned,
  useSearchQueriesActions,
  useSearchQueryEntry,
} from "@/stores/search-queries-store";
import { useActiveTheme } from "@/stores/theme-store";
import {
  getSearchSortColorHex,
  getSearchSortLabel,
} from "../-lib/search-sort-config";
import { queryToHydrusSearch } from "../-lib/query-to-hydrus-search";
import { SearchSortTag } from "./search-sort-tag";
import { SearchEntryDates } from "./search-entry-dates";
import { useHydrusSearchPageActions } from "./hydrus-search-page-actions";

export function SearchEntryCard({ searchId }: { searchId: string }) {
  const entry = useSearchQueryEntry(searchId);
  const displayName = useSearchDisplayName(searchId);
  const isPinned = useSearchPinned(searchId);
  const {
    duplicateSearchEntry,
    deleteSearchEntry,
    renameSearchEntry,
    setSearchPinned,
  } = useSearchQueriesActions();
  const queryClient = useQueryClient();

  const { staged } = entry;
  const theme = useActiveTheme();

  const searchTags = useMemo(
    () => queryToHydrusSearch(staged.query),
    [staged.query],
  );
  const hydrusPageActions = useHydrusSearchPageActions({
    searchId,
    searchIsPinned: isPinned,
    searchState: staged,
    displayName,
    searchTags,
  });

  const sortLabel = getSearchSortLabel(staged.sort);
  const sortColor = getThemeAdjustedColorFromHex(
    getSearchSortColorHex(staged.sort),
    theme,
  );
  const [isRenaming, setIsRenaming] = useState(false);
  const renameInputRef = useRef<HTMLInputElement>(null);

  const handleSave = useCallback(
    (e?: React.MouseEvent) => {
      e?.preventDefault();
      e?.stopPropagation();
      const clonedSearchId = duplicateSearchEntry(searchId);
      copySearchCache(queryClient, searchId, clonedSearchId);
    },
    [searchId, duplicateSearchEntry, queryClient],
  );

  const handleDelete = useCallback(
    (e?: React.MouseEvent) => {
      e?.preventDefault();
      e?.stopPropagation();
      deleteSearchEntry(searchId);
    },
    [searchId, deleteSearchEntry],
  );

  const handleStartRename = useCallback((e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    setIsRenaming(true);
    requestAnimationFrame(() => renameInputRef.current?.focus());
  }, []);

  const handleTogglePinned = useCallback(
    (e?: React.MouseEvent) => {
      e?.preventDefault();
      e?.stopPropagation();
      setSearchPinned(searchId, !isPinned);
    },
    [searchId, isPinned, setSearchPinned],
  );

  const handleRename = useCallback(
    (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      const newName = renameInputRef.current?.value.trim() ?? "";
      if (!newName) {
        setIsRenaming(false);
        return;
      }
      const newId = encodeURIComponent(newName);
      if (newId === searchId) {
        // Same ID — just update display name
        renameSearchEntry(searchId, searchId, newName);
        setIsRenaming(false);
        return;
      }
      const renamedSearchId = renameSearchEntry(searchId, newId, newName);
      copySearchCache(queryClient, searchId, renamedSearchId, true);
      setIsRenaming(false);
    },
    [searchId, renameSearchEntry, queryClient],
  );

  return (
    <div className="bg-card border-border/60 has-[>a:hover]:border-ring/40 @container/search-card relative flex flex-col gap-2.5 rounded-2xl border p-3 transition-colors sm:gap-3 sm:p-4 dark:border-transparent dark:has-[>a:hover]:border-transparent">
      {!isRenaming && (
        <Link
          to="/search/$searchId"
          params={{ searchId }}
          aria-label={displayName}
          className="focus-visible:inset-ring-focus-ring hover:bg-accent/40 dark:hover:bg-accent/55 absolute inset-0 z-0 rounded-2xl outline-hidden transition-colors focus-visible:inset-ring-2"
        />
      )}
      <div className="pointer-events-none relative z-20 flex min-w-0 items-start justify-between gap-2 sm:gap-3">
        <div className="pointer-events-none min-w-0 flex-1 basis-48">
          {isRenaming ? (
            <form
              onSubmit={handleRename}
              onClick={(e) => e.stopPropagation()}
              className="pointer-events-auto"
            >
              <Input
                ref={renameInputRef}
                name="newname"
                defaultValue={displayName}
                aria-label="Search name"
                onBlur={(e) =>
                  handleRename(
                    e as unknown as React.SubmitEvent<HTMLFormElement>,
                  )
                }
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setIsRenaming(false);
                  }
                }}
                className="h-10 w-full sm:w-72"
                autoComplete="off"
              />
            </form>
          ) : (
            <span className="flex min-h-9 min-w-0 items-center gap-1 text-lg/6 font-semibold">
              {isPinned && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleTogglePinned}
                  type="button"
                  title="Unpin"
                  aria-label="Unpin saved search"
                  className="group pointer-events-auto relative hidden size-4 shrink-0 @3xs/search-card:inline-flex @sm/search-card:size-6 @md/search-card:size-9"
                >
                  <IconPinned className="size-5 group-hover:hidden group-focus-visible:hidden" />
                  <IconPinnedOff className="hidden size-5 group-hover:block group-focus-visible:block" />
                </Button>
              )}
              <span className="min-w-[5ch] wrap-break-word">{displayName}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleStartRename}
                type="button"
                title="Rename"
                aria-label="Rename saved search"
                className="pointer-events-auto hidden size-9 shrink-0 @md/search-card:inline-flex"
              >
                <IconEdit className="size-5.5 -translate-y-px" />
              </Button>
            </span>
          )}
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  title="Search actions"
                  aria-label={`Actions for ${displayName}`}
                  className="size-9 shrink-0"
                >
                  <IconDots className="size-5" />
                </Button>
              }
            />
            <DropdownMenuContent side="bottom" align="end" className="w-max">
              <DropdownMenuItem onClick={handleTogglePinned}>
                {isPinned ? <IconPinnedOff /> : <IconPin />}
                {isPinned ? "Unpin" : "Pin"}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleStartRename}>
                <IconEdit />
                Rename
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleSave}>
                <IconCopy />
                Clone
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {hydrusPageActions.map((action) =>
                action.renderOverflow ? (
                  <Fragment key={action.id}>
                    {action.renderOverflow(action)}
                  </Fragment>
                ) : (
                  <OverflowActionItem key={action.id} action={action} />
                ),
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleDelete} variant="destructive">
                <IconTrash />
                Delete
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <SearchEntryDates entry={entry} />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div className="pointer-events-none relative z-10 flex min-w-0 flex-col gap-2">
        {searchTags.length > 0 ? (
          <div className="pointer-events-none select-none **:select-none">
            <SearchTagList
              tags={searchTags}
              interactive={false}
              badgeSize="compact-mobile-wrap"
            >
              <SearchSortTag
                label={sortLabel}
                sort={staged.sort}
                color={sortColor}
                size="compact-mobile-wrap"
              />
            </SearchTagList>
          </div>
        ) : (
          <Badge
            variant="outline"
            size="compact-mobile-wrap"
            className="select-none"
          >
            No query yet
          </Badge>
        )}
      </div>
    </div>
  );
}
