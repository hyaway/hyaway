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
afterEach(cleanup);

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
      id = searches.createSearchFromTags(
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
      id = searches.createSearchFromTags(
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
      id = searches.createSearchFromTags(tags, "or");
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
  expect(() => searches.createSearchFromTags(["", " "], "or")).toThrow(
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
      id = searches.createSearchFromTags(["creator:alice"], combinator);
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
    id = searches.createSearchFromTag("system:inbox");
  });
  const entry = renderHook(() => useSearchQueryEntry(id)).result.current;
  expect(entry.staged.query.rules[0]).toMatchObject({ field: "inbox" });
  expect(queryToHydrusSearch(entry.staged.query)).toEqual([
    "system:inbox",
    "system:limit = 256",
  ]);
});
