// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  useSearchQueriesActions,
  useSearchQueryCount,
  useSearchQueryEntry,
} from "./search-queries-store";
import {
  getDefaultQuery,
  useSearchSettingsActions,
} from "./search-settings-store";
import { createSearchRule } from "./search-defaults";
import { queryToHydrusSearch } from "@/routes/_auth/(search)/-lib/query-to-hydrus-search";
import { getRootSectionId } from "@/routes/_auth/(search)/-lib/system-predicate-builder-helpers";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

beforeEach(() => {
  const settings = renderHook(useSearchSettingsActions).result.current;
  const searches = renderHook(useSearchQueriesActions).result.current;
  act(() => {
    settings.reset();
    searches.clearSavedSearches();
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
