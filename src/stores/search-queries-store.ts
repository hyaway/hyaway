// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { useShallow } from "zustand/shallow";
import {
  areSortConfigsEquivalent,
  createSearchRule,
  emptyStaged,
  ensureSearchQueryIds,
  serializeSearchQueryForComparison,
} from "@/stores/search-defaults";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";
import {
  getDefaultQuery,
  getSearchResultsInstantDefault,
  getSearchRetentionSettings,
  useSavedSearchSort,
} from "@/stores/search-settings-store";
import { generateSearchId, isSearchHidden } from "@/lib/search-entry-utils";
import { isIgnorableTagRuleValue } from "@/lib/search-rule-utils";
import { getNextUniqueName } from "@/lib/unique-name";
import { systemTagToRule } from "@/routes/_auth/(search)/-lib/query-builder-fields";
import type { SavedSearchSort } from "@/stores/search-settings-store";
import type {
  SearchQueryEntry,
  SearchState,
  SortConfig,
} from "@/stores/search-defaults";
import type { RuleGroupType } from "react-querybuilder";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Remove ignorable tag rules and empty sub-groups (recursively). */
function stripEmptyRules(query: RuleGroupType): RuleGroupType {
  const rules = query.rules
    .map((rule) => {
      if ("rules" in rule) return stripEmptyRules(rule);
      return rule;
    })
    .filter(
      (rule) =>
        ("rules" in rule && rule.rules.length > 0) ||
        (!("rules" in rule) &&
          (rule.field !== "tag" || !isIgnorableTagRuleValue(rule.value))),
    );

  if (rules.length === query.rules.length) return query;
  return { ...query, rules };
}

function areSearchStatesEquivalent(
  staged: SearchQueryEntry["staged"],
  committed: SearchQueryEntry["committed"],
  ignoreRuleOrder = false,
): boolean {
  if (!committed) return false;
  if (staged === committed) return true;

  return (
    areSortConfigsEquivalent(staged.sort, committed.sort) &&
    staged.fileServiceKey === committed.fileServiceKey &&
    serializeSearchQueryForComparison(stripEmptyRules(staged.query), {
      ignoreRuleOrder,
    }) ===
      serializeSearchQueryForComparison(stripEmptyRules(committed.query), {
        ignoreRuleOrder,
      })
  );
}

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

function defaultEntry(): SearchQueryEntry {
  const now = Date.now();
  return {
    staged: getDefaultQuery(),
    committed: undefined,
    createdAt: now,
    modifiedAt: now,
    lastOpenedAt: now,
    pinned: false,
  };
}

function markEntryModified(entry: SearchQueryEntry): SearchQueryEntry {
  return {
    ...entry,
    modifiedAt: Date.now(),
  };
}

function compareSearchEntries(
  left: [string, SearchQueryEntry],
  right: [string, SearchQueryEntry],
  sort: SavedSearchSort,
): number {
  const [leftKey, leftEntry] = left;
  const [rightKey, rightEntry] = right;

  let timeComparison: number;
  switch (sort) {
    case "newest-first":
      timeComparison = rightEntry.createdAt - leftEntry.createdAt;
      break;
    case "oldest-first":
      timeComparison = leftEntry.createdAt - rightEntry.createdAt;
      break;
    case "modified-desc":
      timeComparison = rightEntry.modifiedAt - leftEntry.modifiedAt;
      break;
    case "opened-desc":
      timeComparison = rightEntry.lastOpenedAt - leftEntry.lastOpenedAt;
      break;
  }

  if (timeComparison !== 0) return timeComparison;
  return leftKey.localeCompare(rightKey);
}

function getSortedSearchKeys(
  entries: Record<string, SearchQueryEntry>,
  sort: SavedSearchSort,
  pinned: boolean,
): Array<string> {
  return Object.entries(entries)
    .filter(([, entry]) => entry.pinned === pinned)
    .sort((left, right) => compareSearchEntries(left, right, sort))
    .map(([key]) => key);
}

function getAvailableGeneratedSearchKey(
  entries: Record<string, SearchQueryEntry>,
  displayName: string,
): string {
  let nextKey = generateSearchId(displayName);
  while (nextKey in entries) {
    nextKey = generateSearchId(displayName);
  }
  return nextKey;
}

function getAvailableNewSearchKey(
  entries: Record<string, SearchQueryEntry>,
  preferredKey: string,
  displayName: string,
): string {
  if (!(preferredKey in entries)) return preferredKey;
  return getAvailableGeneratedSearchKey(entries, displayName);
}

function getAvailableSearchKey(
  entries: Record<string, SearchQueryEntry>,
  fromKey: string,
  preferredKey: string,
  displayName: string,
): string {
  if (fromKey === preferredKey || !(preferredKey in entries)) {
    return preferredKey;
  }

  return getAvailableGeneratedSearchKey(entries, displayName);
}

function defaultEntries(): Record<string, SearchQueryEntry> {
  return {};
}

const DRAFT_BASE = "Draft";

/**
 * Get the next available unique name for a given base.
 * If "Base" exists, returns "Base (1)". If "Base (1)" exists, returns "Base (2)", etc.
 * If no match exists, returns the base as-is.
 */
export function nextUniqueName(base: string): string {
  const entries = useSearchQueriesStore.getState().entries;
  return getNextUniqueName(
    base,
    Object.values(entries).map((entry) => entry.displayName ?? ""),
  );
}

/** Get the next available "Draft" / "Draft (N)" name based on existing entries. */
export function nextDraftName(): string {
  return nextUniqueName(DRAFT_BASE);
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

type SearchQueriesState = {
  entries: Record<string, SearchQueryEntry>;
  actions: {
    markSearchOpened: (key: string) => void;
    deleteExpiredSearches: () => void;
    /** Update the staged query for an entry (creates if missing). */
    setSearchStagedQuery: (
      key: string,
      query: RuleGroupType,
      displayName?: string,
    ) => void;
    /** Set the user-facing display name for an entry. */
    setSearchDisplayName: (key: string, displayName: string) => void;
    /** Set whether an entry is pinned in search lists. */
    setSearchPinned: (key: string, pinned: boolean) => void;
    /** Update the staged sort for an entry. */
    setSearchStagedSort: (key: string, sort: SortConfig) => void;
    /** Update the staged file domain for an entry. */
    setSearchStagedFileServiceKey: (
      key: string,
      fileServiceKey: string | null,
    ) => void;
    /** Commit: copies staged → committed. */
    commitSearchEntry: (key: string) => void;
    /** Reset staged state to the last committed search snapshot. */
    resetSearchEntryToLastCommit: (key: string) => void;
    /** Reset staged state to an empty query. */
    resetSearchEntryToEmpty: (key: string) => void;
    /** Delete all saved search entries. */
    deleteAllSavedSearches: () => void;
    /** Delete unpinned search entries while preserving pinned searches. */
    deleteUnpinnedSearches: () => void;
    deleteHiddenSearches: () => void;
    /** Delete an entry entirely. */
    deleteSearchEntry: (key: string) => void;
    /** Create a new search entry and return its key. */
    createSearchEntry: (
      displayName: string,
      state?: SearchState,
      options?: { commit?: boolean },
    ) => string;
    /** Copy an entry's current state to a new key and return the new key. */
    duplicateSearchEntry: (fromKey: string) => string;
    /** Move an entry to a new key (rename). */
    renameSearchEntry: (
      fromKey: string,
      toKey: string,
      displayName: string,
    ) => string;
    /** Reuse the latest matching search or create one using new-search defaults. */
    createOrReuseSearchFromTag: (tag: string) => string;
    /** Match the full query, sort, and file domain without modifying reused searches. */
    createOrReuseSearchFromTags: (
      tags: Array<string>,
      combinator: "and" | "or",
      displayName?: string,
    ) => string;
  };
};

type PersistedSearchQueriesStateV0 = {
  entries: Record<
    string,
    Omit<SearchQueryEntry, "lastOpenedAt"> & { lastOpenedAt?: number }
  >;
};

type PersistedSearchQueriesStateV1 = Omit<SearchQueriesState, "actions">;

const useSearchQueriesStore = create<SearchQueriesState>()(
  persist(
    (set, get) => ({
      entries: defaultEntries(),
      actions: {
        markSearchOpened: (key) => {
          const { entries } = get();
          const entry = entries[key] ?? defaultEntry();
          set({
            entries: {
              ...entries,
              [key]: {
                ...entry,
                lastOpenedAt: Date.now(),
              },
            },
          });
        },

        deleteExpiredSearches: () => {
          const { hideUnpinnedSearchesAfterMs, deleteHiddenSearchesAfterMs } =
            getSearchRetentionSettings();
          const { entries } = get();
          if (
            hideUnpinnedSearchesAfterMs === null ||
            deleteHiddenSearchesAfterMs === null
          ) {
            return;
          }
          const cutoff =
            Date.now() -
            (hideUnpinnedSearchesAfterMs + deleteHiddenSearchesAfterMs);
          const retained = Object.entries(entries).filter(
            ([, entry]) =>
              entry.pinned ||
              Math.max(entry.modifiedAt, entry.lastOpenedAt) > cutoff,
          );
          if (retained.length !== Object.keys(entries).length) {
            set({ entries: Object.fromEntries(retained) });
          }
        },

        setSearchStagedQuery: (key, query, displayName) => {
          const { entries } = get();
          const existing = key in entries;
          const entry = entries[key] ?? defaultEntry();
          const updated = markEntryModified({
            ...entry,
            staged: { ...entry.staged, query },
            ...(displayName != null && { displayName }),
          });
          set({
            entries: existing
              ? { ...entries, [key]: updated }
              : { [key]: updated, ...entries },
          });
        },

        setSearchDisplayName: (key, displayName) => {
          const { entries } = get();
          const existing = key in entries;
          const entry = entries[key] ?? defaultEntry();
          const updated = markEntryModified({ ...entry, displayName });
          set({
            entries: existing
              ? { ...entries, [key]: updated }
              : { [key]: updated, ...entries },
          });
        },

        setSearchPinned: (key, pinned) => {
          const { entries } = get();
          const existing = key in entries;
          const entry = entries[key] ?? defaultEntry();
          const updated = markEntryModified({ ...entry, pinned });
          set({
            entries: existing
              ? { ...entries, [key]: updated }
              : { [key]: updated, ...entries },
          });
        },

        setSearchStagedSort: (key, sort) => {
          const { entries } = get();
          const entry = entries[key] ?? defaultEntry();
          set({
            entries: {
              ...entries,
              [key]: {
                ...markEntryModified(entry),
                staged: { ...entry.staged, sort },
              },
            },
          });
        },

        setSearchStagedFileServiceKey: (key, fileServiceKey) => {
          const { entries } = get();
          const entry = entries[key] ?? defaultEntry();
          set({
            entries: {
              ...entries,
              [key]: {
                ...markEntryModified(entry),
                staged: { ...entry.staged, fileServiceKey },
              },
            },
          });
        },

        commitSearchEntry: (key) => {
          const { entries } = get();
          const entry = entries[key] ?? defaultEntry();
          const cleanedQuery = stripEmptyRules(entry.staged.query);
          const committed =
            cleanedQuery !== entry.staged.query
              ? { ...entry.staged, query: cleanedQuery }
              : entry.staged;
          set({
            entries: {
              ...entries,
              [key]: markEntryModified({ ...entry, committed }),
            },
          });
        },

        resetSearchEntryToLastCommit: (key) => {
          const { entries } = get();
          const current = entries[key] ?? defaultEntry();
          set({
            entries: {
              ...entries,
              [key]: {
                ...markEntryModified(current),
                staged: current.committed ?? getDefaultQuery(),
              },
            },
          });
        },

        resetSearchEntryToEmpty: (key) => {
          const { entries } = get();
          const current = entries[key] ?? defaultEntry();
          set({
            entries: {
              ...entries,
              [key]: {
                ...markEntryModified(current),
                staged: emptyStaged(),
              },
            },
          });
        },

        deleteHiddenSearches: () => {
          const { entries } = get();
          const { hideUnpinnedSearchesAfterMs } = getSearchRetentionSettings();
          const now = Date.now();
          set({
            entries: Object.fromEntries(
              Object.entries(entries).filter(
                ([, entry]) =>
                  !isSearchHidden(entry, hideUnpinnedSearchesAfterMs, now),
              ),
            ),
          });
        },

        deleteAllSavedSearches: () => {
          set({ entries: defaultEntries() });
        },

        deleteUnpinnedSearches: () => {
          const { entries } = get();
          const pinnedEntries = Object.fromEntries(
            Object.entries(entries).filter(([, entry]) => entry.pinned),
          );

          set({
            entries:
              Object.keys(pinnedEntries).length > 0
                ? pinnedEntries
                : defaultEntries(),
          });
        },

        deleteSearchEntry: (key) => {
          const { entries } = get();
          const { [key]: _, ...rest } = entries;
          set({
            entries: Object.keys(rest).length > 0 ? rest : defaultEntries(),
          });
        },

        createSearchEntry: (
          displayName,
          state = getDefaultQuery(),
          options,
        ) => {
          const { entries } = get();
          const searchId = getAvailableGeneratedSearchKey(entries, displayName);
          const now = Date.now();
          set({
            entries: {
              [searchId]: {
                staged: state,
                committed: options?.commit ? state : undefined,
                createdAt: now,
                modifiedAt: now,
                lastOpenedAt: now,
                displayName,
                pinned: false,
              },
              ...entries,
            },
          });
          return searchId;
        },

        duplicateSearchEntry: (fromKey) => {
          const { entries } = get();
          const source = entries[fromKey] ?? defaultEntry();
          const baseName = source.displayName ?? fromKey;
          const match = baseName.match(/^(.*?)\s*\((\d+)\)$/);
          const cloneName = nextUniqueName(match ? match[1] : baseName);
          const targetKey = getAvailableNewSearchKey(
            entries,
            generateSearchId(cloneName),
            cloneName,
          );
          const now = Date.now();
          set({
            entries: {
              [targetKey]: {
                ...source,
                committed: source.committed ?? source.staged,
                createdAt: now,
                modifiedAt: now,
                lastOpenedAt: now,
                displayName: cloneName,
                pinned: false,
              },
              ...entries,
            },
          });
          return targetKey;
        },

        renameSearchEntry: (fromKey, toKey, newDisplayName) => {
          const { entries } = get();
          const source = entries[fromKey] ?? defaultEntry();
          const targetKey = getAvailableSearchKey(
            entries,
            fromKey,
            toKey,
            newDisplayName,
          );

          if (fromKey === targetKey) {
            set({
              entries: {
                ...entries,
                [fromKey]: markEntryModified({
                  ...source,
                  displayName: newDisplayName,
                }),
              },
            });
            return targetKey;
          }

          if (!(fromKey in entries)) {
            set({
              entries: {
                ...entries,
                [targetKey]: markEntryModified({
                  ...source,
                  displayName: newDisplayName,
                }),
              },
            });
            return targetKey;
          }

          const newEntries: typeof entries = {};
          for (const key of Object.keys(entries)) {
            if (key === fromKey) {
              newEntries[targetKey] = {
                ...source,
                modifiedAt: Date.now(),
                displayName: newDisplayName,
              };
            } else {
              newEntries[key] = entries[key];
            }
          }
          set({ entries: newEntries });
          return targetKey;
        },

        createOrReuseSearchFromTags: (tags, combinator, displayName) => {
          const uniqueTags = [...new Set(tags.filter((tag) => tag.trim()))];
          if (uniqueTags.length === 0)
            throw new Error("At least one tag is required to create a search.");
          const base = getDefaultQuery();
          const tagRules = uniqueTags.map((tag) =>
            createSearchRule(
              systemTagToRule(tag) ?? {
                field: "tag",
                operator: "=",
                value: tag,
              },
            ),
          );
          const groupTagsWithOr = combinator === "or" && tagRules.length > 1;
          const defaultRules =
            base.query.combinator === "and"
              ? base.query.rules.filter(
                  (rule) =>
                    groupTagsWithOr ||
                    !("field" in rule) ||
                    !tagRules.some(
                      (primary) =>
                        primary.field === rule.field &&
                        primary.value === rule.value,
                    ),
                )
              : base.query.rules.length > 0
                ? [base.query]
                : [];
          const state: SearchState = {
            ...base,
            query: ensureSearchQueryIds({
              combinator: "and",
              rules: [
                ...(groupTagsWithOr
                  ? [{ combinator: "or", rules: tagRules }]
                  : tagRules),
                ...defaultRules,
              ],
            }),
            fileServiceKey: base.fileServiceKey ?? null,
          };
          const match = Object.entries(get().entries)
            .filter(([, entry]) =>
              areSearchStatesEquivalent(entry.staged, state, true),
            )
            .sort((left, right) =>
              compareSearchEntries(left, right, "modified-desc"),
            )
            .at(0);
          if (match) return match[0];
          return get().actions.createSearchEntry(
            nextUniqueName(
              displayName ??
                uniqueTags.join(combinator === "or" ? " OR " : " AND "),
            ),
            state,
            { commit: getSearchResultsInstantDefault() },
          );
        },

        createOrReuseSearchFromTag: (tag) =>
          get().actions.createOrReuseSearchFromTags([tag], "and"),
      },
    }),
    {
      name: "hyaway-search-queries",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ actions, ...rest }) => rest,
      migrate: (persisted, version) =>
        version < 1
          ? migrateSearchQueriesStateV0ToV1(
              persisted as PersistedSearchQueriesStateV0,
            )
          : (persisted as PersistedSearchQueriesStateV1),
      onRehydrateStorage: () => (state) =>
        state?.actions.deleteExpiredSearches(),
    },
  ),
);

function migrateSearchQueriesStateV0ToV1(
  state: PersistedSearchQueriesStateV0,
): PersistedSearchQueriesStateV1 {
  const now = Date.now();
  return {
    ...state,
    entries: Object.fromEntries(
      Object.entries(state.entries).map(([key, entry]) => [
        key,
        { ...entry, lastOpenedAt: entry.lastOpenedAt ?? now },
      ]),
    ),
  };
}

setupCrossTabSync(useSearchQueriesStore);

// ---------------------------------------------------------------------------
// Selector hooks
// ---------------------------------------------------------------------------

const DEFAULT_ENTRY = defaultEntry();

/** Get a single search entry (returns a stable default when missing). */
export const useSearchQueryEntry = (key: string): SearchQueryEntry =>
  useSearchQueriesStore((state) => state.entries[key] ?? DEFAULT_ENTRY);

/** Read a search entry's display name imperatively (e.g. for notifications). */
export const getSearchQueryName = (key: string): string | undefined =>
  (
    useSearchQueriesStore.getState().entries[key] as
      SearchQueryEntry | undefined
  )?.displayName;

/** Get existing search entries for a set of keys. Missing entries are omitted. */
export const useExistingSearchQueryEntries = (keys: Array<string>) =>
  useSearchQueriesStore(
    useShallow((state) => {
      const entries: Partial<Record<string, SearchQueryEntry>> = {};
      for (const key of keys) {
        const entry = state.entries[key] as SearchQueryEntry | undefined;
        if (entry) entries[key] = entry;
      }
      return entries;
    }),
  );

/** Get committed state for a search entry. */
export const useCommittedSearch = (key: string) =>
  useSearchQueriesStore(
    (state) => (state.entries[key] as SearchQueryEntry | undefined)?.committed,
  );

/** True when staged and committed are not the same snapshot. */
export const useSearchDirty = (key: string) =>
  useSearchQueriesStore((state) => {
    const entry = state.entries[key] as SearchQueryEntry | undefined;
    if (!entry) return false;
    return !areSearchStatesEquivalent(entry.staged, entry.committed);
  });

export const useSearchQueriesActions = () =>
  useSearchQueriesStore((state) => state.actions);

export const useSearchQueryCount = () =>
  useSearchQueriesStore((state) => Object.keys(state.entries).length);

/** Get all search keys. */
export const useSearchKeys = () =>
  useSearchQueriesStore(useShallow((state) => Object.keys(state.entries)));

/** Get pinned search keys. */
export const usePinnedSearchKeys = () => {
  const sort = useSavedSearchSort();
  return useSearchQueriesStore(
    useShallow((state) => getSortedSearchKeys(state.entries, sort, true)),
  );
};

/** Get unpinned search keys. */
export const useOtherSearchKeys = () => {
  const sort = useSavedSearchSort();
  return useSearchQueriesStore(
    useShallow((state) => getSortedSearchKeys(state.entries, sort, false)),
  );
};

/** Whether a search entry is pinned. */
export const useSearchPinned = (key: string) =>
  useSearchQueriesStore(
    (state) =>
      (state.entries[key] as SearchQueryEntry | undefined)?.pinned ?? false,
  );

/** Get display name for a search entry (falls back to key). */
export const useSearchDisplayName = (key: string) =>
  useSearchQueriesStore(
    (state) =>
      (state.entries[key] as SearchQueryEntry | undefined)?.displayName ?? key,
  );

/** Commit a search entry outside of React. */
export const commitSearch = (key: string) =>
  useSearchQueriesStore.getState().actions.commitSearchEntry(key);

/** Get display name outside of React (falls back to key). */
export const getSearchDisplayName = (key: string) => {
  const entry = useSearchQueriesStore.getState().entries[key] as
    SearchQueryEntry | undefined;
  return entry?.displayName ?? key;
};
