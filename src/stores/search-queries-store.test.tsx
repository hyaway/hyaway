// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";
import { DAY_IN_MS as DAY } from "@/lib/time-constants";
import { queryToHydrusSearch } from "@/routes/_auth/(search)/-lib/query-to-hydrus-search";
import { getRootSectionId } from "@/routes/_auth/(search)/-lib/system-predicate-builder-helpers";
import {
  useOtherSearchKeys,
  useSearchQueriesActions,
  useSearchQueryCount,
  useSearchQueryEntry,
} from "./search-queries-store";
import {
  getDefaultQuery,
  useSearchSettingsActions,
} from "./search-settings-store";
import { createSearchRule } from "./search-defaults";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

const searchStore = vi
  .mocked(setupCrossTabSync)
  .mock.calls.map(([store]) => store)
  .find(
    (store) => store.persist.getOptions().name === "hyaway-search-queries",
  )!;

beforeEach(() => {
  const settings = renderHook(useSearchSettingsActions).result.current;
  const searches = renderHook(useSearchQueriesActions).result.current;
  act(() => {
    settings.reset();
    searches.deleteAllSavedSearches();
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each(["and", "or"] as const)(
  "creates a %s tag group without broadening default filters or changing their sort/domain",
  (combinator) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    const defaults = {
      ...getDefaultQuery(),
      query: {
        combinator: "or",
        rules: [
          createSearchRule({ field: "tag", operator: "=", value: "landscape" }),
          createSearchRule({ field: "tag", operator: "=", value: "portrait" }),
        ],
      },
      fileServiceKey: "local-files",
    };
    act(() => {
      settings.setDefaultQuery(defaults);
      settings.setSearchResultsInstantDefault(true);
    });
    let id = "";
    act(() => {
      id = searches.createOrReuseSearchFromTags(
        ["creator:alice", "creator:bob", "creator:alice"],
        combinator,
      );
    });
    const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
    expect(() => entry.staged.query.rules.map(getRootSectionId)).not.toThrow();
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      ...(combinator === "or"
        ? [["creator:alice", "creator:bob"]]
        : ["creator:alice", "creator:bob"]),
      ["landscape", "portrait"],
    ]);
    expect(entry.staged.query.combinator).toBe("and");
    expect(entry.staged.sort).toEqual(defaults.sort);
    expect(entry.staged.fileServiceKey).toBe("local-files");
    expect(entry.committed).toEqual(entry.staged);
    expect(getDefaultQuery()).toEqual(defaults);
  },
);

test.each(["and", "or"] as const)(
  "converts %s namespace matching with standard defaults and an existing OR group",
  (combinator) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    const defaults = getDefaultQuery();
    act(() =>
      settings.setDefaultQuery({
        ...defaults,
        query: {
          ...defaults.query,
          rules: [
            ...defaults.query.rules,
            {
              combinator: "or",
              rules: [
                createSearchRule({
                  field: "tag",
                  operator: "=",
                  value: "landscape",
                }),
                createSearchRule({
                  field: "tag",
                  operator: "=",
                  value: "portrait",
                }),
              ],
            },
          ],
        },
      }),
    );
    let id = "";
    act(() => {
      id = searches.createOrReuseSearchFromTags(
        ["creator:alice", "creator:bob"],
        combinator,
      );
    });
    const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
    expect(() => entry.staged.query.rules.map(getRootSectionId)).not.toThrow();
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      ...(combinator === "or"
        ? [["creator:alice", "creator:bob"]]
        : ["creator:alice", "creator:bob"]),
      "system:limit = 256",
      ["landscape", "portrait"],
    ]);
  },
);

test.each([[["creator:alice"]], [["creator:alice", "creator:alice"]]])(
  "keeps a single unique tag as a plain predicate in manual mode: %j",
  (tags) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    let id = "";
    act(() => {
      settings.setSearchResultsInstantDefault(false);
      id = searches.createOrReuseSearchFromTags(tags, "or");
    });
    const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
    expect(entry.staged.query.rules[0]).toMatchObject({
      field: "tag",
      value: "creator:alice",
    });
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      "creator:alice",
      "system:limit = 256",
    ]);
    expect(() => entry.staged.query.rules.map(getRootSectionId)).not.toThrow();
    expect(entry.committed).toBeUndefined();
  },
);

test("refuses an empty tag search without creating a page", () => {
  const searches = renderHook(useSearchQueriesActions).result.current;
  expect(() => searches.createOrReuseSearchFromTags(["", " "], "or")).toThrow(
    "At least one tag is required",
  );
  expect(renderHook(useSearchQueryCount).result.current).toBe(0);
});

test.each(["and", "or"] as const)(
  "single-tag %s searches preserve duplicate removal without dropping negative defaults",
  (combinator) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    const defaults = getDefaultQuery();
    act(() =>
      settings.setDefaultQuery({
        ...defaults,
        query: {
          combinator: "and",
          rules: [
            createSearchRule({
              field: "tag",
              operator: "=",
              value: "creator:alice",
            }),
            createSearchRule({
              field: "tag",
              operator: "=",
              value: "-creator:alice",
            }),
            ...defaults.query.rules,
          ],
        },
      }),
    );
    let id = "";
    act(() => {
      id = searches.createOrReuseSearchFromTags(["creator:alice"], combinator);
    });
    const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      "creator:alice",
      "-creator:alice",
      "system:limit = 256",
    ]);
    expect(() => entry.staged.query.rules.map(getRootSectionId)).not.toThrow();
  },
);

test("single-tag searches still convert system tags into system rules", () => {
  const searches = renderHook(useSearchQueriesActions).result.current;
  let id = "";
  act(() => {
    id = searches.createOrReuseSearchFromTag("system:inbox");
  });
  const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
  expect(entry.staged.query.rules[0]).toMatchObject({ field: "inbox" });
  expect(queryToHydrusSearch(entry.staged.query)).toEqual([
    "system:inbox",
    "system:limit = 256",
  ]);
});

test.each(["and", "or"] as const)(
  "reuses the most recently modified matching %s search without changing it",
  (combinator) => {
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    const defaults = getDefaultQuery();
    act(() => {
      settings.setSearchResultsInstantDefault(false);
      settings.setDefaultQuery({
        ...defaults,
        query: {
          ...defaults.query,
          rules: [
            ...defaults.query.rules,
            {
              combinator: "or",
              rules: [
                createSearchRule({
                  field: "tag",
                  operator: "=",
                  value: "landscape",
                }),
                createSearchRule({
                  field: "tag",
                  operator: "=",
                  value: "portrait",
                }),
              ],
            },
          ],
        },
      });
    });
    let first = "";
    act(() => {
      first = searches.createOrReuseSearchFromTags(
        ["creator:alice", "creator:bob"],
        combinator,
      );
    });
    const original = renderHook(() => useSearchQueryEntry(first)).result
      .current;
    const reordered = {
      ...original.staged,
      query: {
        ...original.staged.query,
        rules: [...original.staged.query.rules]
          .reverse()
          .map((rule) =>
            "rules" in rule
              ? { ...rule, rules: [...rule.rules].reverse() }
              : rule,
          ),
      },
    };
    now.mockReturnValue(2000);
    let newer = "";
    act(() => {
      newer = searches.createSearchEntry("Newer matching search", reordered);
    });
    now.mockReturnValue(3000);
    act(() => {
      searches.setSearchStagedQuery(first, reordered.query);
      searches.setSearchDisplayName(first, "Keep this name");
      searches.setSearchPinned(first, true);
      settings.setSearchResultsInstantDefault(true);
    });
    const before = renderHook(() => useSearchQueryEntry(first)).result.current;
    let reused = "";
    act(() => {
      reused = searches.createOrReuseSearchFromTags(
        ["creator:bob", "creator:alice"],
        combinator,
      );
    });
    expect(reused).toBe(first);
    expect(reused).not.toBe(newer);
    expect(renderHook(useSearchQueryCount).result.current).toBe(2);
    expect(renderHook(() => useSearchQueryEntry(first)).result.current).toBe(
      before,
    );
    expect(before.committed).toBeUndefined();
  },
);

test.each(["sort", "domain", "defaults", "combinator"] as const)(
  "creates a new search when %s differs",
  (difference) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    const searches = renderHook(useSearchQueriesActions).result.current;
    let first = "";
    act(() => {
      first = searches.createOrReuseSearchFromTags(
        ["creator:alice", "creator:bob"],
        "or",
      );
    });
    const original = renderHook(() => useSearchQueryEntry(first)).result
      .current;
    act(() => {
      if (difference === "sort") {
        searches.setSearchStagedSort(first, {
          ...original.staged.sort,
          sortAsc: !original.staged.sort.sortAsc,
        });
      } else if (difference === "domain") {
        searches.setSearchStagedFileServiceKey(first, "another-domain");
      } else if (difference === "defaults") {
        const defaults = getDefaultQuery();
        settings.setDefaultQuery({
          ...defaults,
          query: {
            ...defaults.query,
            rules: [
              createSearchRule({ field: "limit", operator: "=", value: 50 }),
            ],
          },
        });
      }
    });
    const before = renderHook(() => useSearchQueryEntry(first)).result.current;
    let next = "";
    act(() => {
      next = searches.createOrReuseSearchFromTags(
        ["creator:alice", "creator:bob"],
        difference === "combinator" ? "and" : "or",
      );
    });
    expect(next).not.toBe(first);
    expect(renderHook(useSearchQueryCount).result.current).toBe(2);
    expect(renderHook(() => useSearchQueryEntry(first)).result.current).toBe(
      before,
    );
  },
);

test("does not reuse a matching committed search when its draft has different filters", () => {
  const searches = renderHook(useSearchQueriesActions).result.current;
  let first = "";
  act(() => {
    first = searches.createOrReuseSearchFromTag("creator:alice");
  });
  const original = renderHook(() => useSearchQueryEntry(first)).result.current;
  act(() => {
    searches.setSearchStagedQuery(first, {
      ...original.staged.query,
      rules: [
        ...original.staged.query.rules,
        createSearchRule({
          field: "tag",
          operator: "=",
          value: "series:example",
        }),
      ],
    });
  });
  const before = renderHook(() => useSearchQueryEntry(first)).result.current;
  let next = "";
  act(() => {
    next = searches.createOrReuseSearchFromTag("creator:alice");
  });
  expect(next).not.toBe(first);
  expect(renderHook(useSearchQueryCount).result.current).toBe(2);
  expect(renderHook(() => useSearchQueryEntry(first)).result.current).toBe(
    before,
  );
});

test("persists openings independently of edits and sorts by last opened", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  const settings = renderHook(useSearchSettingsActions).result.current;
  let first = "";
  let second = "";
  act(() => {
    first = searches.createSearchEntry("First");
    now.mockReturnValue(2 * DAY);
    second = searches.createSearchEntry("Second");
    now.mockReturnValue(3 * DAY);
    searches.markSearchOpened(first);
    settings.setSavedSearchSort("opened-desc");
  });
  const entry = renderHook(() => useSearchQueryEntry(first)).result.current;
  expect(entry.lastOpenedAt).toBe(3 * DAY);
  expect(entry.modifiedAt).toBe(DAY);
  expect(
    renderHook(() => useSearchQueryEntry(second)).result.current.lastOpenedAt,
  ).toBe(2 * DAY);
  expect(renderHook(useOtherSearchKeys).result.current).toEqual([
    first,
    second,
  ]);
  const saved = JSON.parse(localStorage.getItem("hyaway-search-queries")!);
  expect(saved.state.entries[first].lastOpenedAt).toBe(3 * DAY);
  act(() => {
    now.mockReturnValue(4 * DAY);
    searches.setSearchDisplayName(second, "Edited second");
  });
  expect(renderHook(useOtherSearchKeys).result.current).toEqual([
    first,
    second,
  ]);
});

test("rehydration deletes at the total age boundary using the younger of opened and modified", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  const settings = renderHook(useSearchSettingsActions).result.current;
  let opened = "";
  let edited = "";
  let pinned = "";
  act(() => {
    opened = searches.createSearchEntry("Opened");
    edited = searches.createSearchEntry("Edited");
    pinned = searches.createSearchEntry("Pinned");
    searches.setSearchPinned(pinned, true);
    settings.setDeleteHiddenSearchesAfterMs(30 * DAY);
    now.mockReturnValue(10 * DAY);
    searches.markSearchOpened(opened);
    searches.setSearchDisplayName(edited, "Recently edited");
    now.mockReturnValue(70 * DAY - 1);
  });
  await rehydrateSearches();
  expect(renderHook(useSearchQueryCount).result.current).toBe(3);
  act(() => {
    now.mockReturnValue(70 * DAY);
  });
  await rehydrateSearches();
  expect(renderHook(useSearchQueryCount).result.current).toBe(1);
  const saved = JSON.parse(localStorage.getItem("hyaway-search-queries")!);
  expect(Object.keys(saved.state.entries)).toEqual([pinned]);
});

test.each(["default", "hiding-disabled"] as const)(
  "rehydration keeps old searches with %s retention",
  async (mode) => {
    const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
    const searches = renderHook(useSearchQueriesActions).result.current;
    const settings = renderHook(useSearchSettingsActions).result.current;
    act(() => {
      searches.createSearchEntry("Old");
      if (mode === "hiding-disabled") {
        settings.setHideUnpinnedSearchesAfterMs(null);
        settings.setDeleteHiddenSearchesAfterMs(DAY);
      }
      now.mockReturnValue(1000 * DAY);
    });
    await rehydrateSearches();
    expect(renderHook(useSearchQueryCount).result.current).toBe(1);
  },
);

test.each(["open", "edit", "rename", "pin"] as const)(
  "%s renews an old search before rehydration",
  async (operation) => {
    const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
    const searches = renderHook(useSearchQueriesActions).result.current;
    const settings = renderHook(useSearchSettingsActions).result.current;
    let id = "";
    act(() => {
      id = searches.createSearchEntry("Old");
      settings.setDeleteHiddenSearchesAfterMs(DAY);
      now.mockReturnValue(31 * DAY);
    });
    act(() => {
      now.mockReturnValue(32 * DAY);
      if (operation === "open") searches.markSearchOpened(id);
      if (operation === "edit") searches.setSearchDisplayName(id, "Edited");
      if (operation === "rename")
        id = searches.renameSearchEntry(id, "renamed", "Renamed");
      if (operation === "pin") searches.setSearchPinned(id, true);
    });
    await rehydrateSearches();
    expect(renderHook(useSearchQueryCount).result.current).toBe(1);
  },
);

test("clones are considered opened at creation without inheriting the last opening", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  let source = "";
  let clone = "";
  act(() => {
    source = searches.createSearchEntry("Old");
    searches.markSearchOpened(source);
    now.mockReturnValue(31 * DAY);
    clone = searches.duplicateSearchEntry(source);
  });
  const entry = renderHook(() => useSearchQueryEntry(clone)).result.current;
  expect(entry.lastOpenedAt).toBe(31 * DAY);
  expect(entry.createdAt).toBe(31 * DAY);
});

test("migrates missing opening times to now before expiry cleanup and persists them", async () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  const settings = renderHook(useSearchSettingsActions).result.current;
  let id = "";
  act(() => {
    id = searches.createSearchEntry("Old");
    settings.setDeleteHiddenSearchesAfterMs(DAY);
  });
  const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
  const { lastOpenedAt: _, ...legacy } = entry;
  localStorage.setItem(
    "hyaway-search-queries",
    JSON.stringify({
      state: {
        entries: {
          missing: legacy,
          opened: { ...entry, lastOpenedAt: 90 * DAY },
          expired: entry,
        },
      },
      version: 0,
    }),
  );
  now.mockReturnValue(100 * DAY);
  await rehydrateSearches();
  expect(renderHook(useSearchQueryCount).result.current).toBe(2);
  expect(
    renderHook(() => useSearchQueryEntry("missing")).result.current
      .lastOpenedAt,
  ).toBe(100 * DAY);
  expect(
    renderHook(() => useSearchQueryEntry("opened")).result.current.lastOpenedAt,
  ).toBe(90 * DAY);
  const saved = JSON.parse(localStorage.getItem("hyaway-search-queries")!);
  expect(saved.version).toBe(1);
  expect(saved.state.entries.missing.lastOpenedAt).toBe(100 * DAY);
  expect(saved.state.entries.expired).toBeUndefined();
  now.mockReturnValue(110 * DAY);
  await rehydrateSearches();
  expect(
    renderHook(() => useSearchQueryEntry("missing")).result.current
      .lastOpenedAt,
  ).toBe(100 * DAY);
});

async function rehydrateSearches() {
  await act(async () => {
    await searchStore.persist.rehydrate();
  });
}
