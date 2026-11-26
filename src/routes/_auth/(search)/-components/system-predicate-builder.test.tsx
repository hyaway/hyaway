// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { HydrusFileSortType } from "@/integrations/hydrus-api/models";
import { SearchQueryBuilder } from "./system-predicate-builder";
import type { ReactNode } from "react";
import type * as ReactQueryBuilder from "react-querybuilder";

const runtime = vi.hoisted(() => ({ loaded: false, initialOpen: false }));
vi.mock("react-querybuilder", async (original) => {
  const module = await original<typeof ReactQueryBuilder>();
  runtime.loaded = true;
  return module;
});
vi.mock("../-hooks/use-search-page-state", () => ({
  useSearchPageState: () => {
    const [builderOpen, setBuilderOpen] = useState(runtime.initialOpen);
    return {
      searchId: "entry",
      builderOpen,
      setBuilderOpen,
      instantSearch: false,
    };
  },
}));
vi.mock("@/stores/search-queries-store", () => ({
  useSearchDirty: () => false,
  useSearchQueryEntry: () => ({
    staged: {
      fileServiceKey: null,
      sort: { sortType: HydrusFileSortType.ImportTime, sortAsc: false },
      query: {
        id: "root",
        combinator: "and",
        rules: [{ id: "tag-rule", field: "tag", operator: "=", value: "test" }],
      },
    },
  }),
  useSearchQueriesActions: () => ({
    commitSearchEntry: vi.fn(),
    resetSearchEntryToLastCommit: vi.fn(),
    resetSearchEntryToEmpty: vi.fn(),
    setSearchStagedFileServiceKey: vi.fn(),
    setSearchStagedQuery: vi.fn(),
    setSearchStagedSort: vi.fn(),
  }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "dark" }));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({ data: undefined }),
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({ ratingServices: [] }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useTagColor: () => "rgb(100, 150, 200)",
}));
vi.mock("@/components/tag/tag-badge-selection", () => ({
  SELECTED_TAG_BADGE_CLASSNAME: "selected-tag",
  SELECTED_TAG_BADGE_TRIGGER_CLASSNAME: "selected-tag-trigger",
  useSelectedTagBadgeStyle: () => ({}),
}));
vi.mock("@/components/tag/tag-badge", () => ({
  TagBadgeFromString: ({ displayTag }: { displayTag: string }) => (
    <span>{displayTag}</span>
  ),
  OrTagBadge: ({ tags }: { tags: Array<string> }) => (
    <span>{tags.join(", ")}</span>
  ),
}));
vi.mock("@/components/tag/tag-autocomplete-input", () => ({
  TagAutocompleteInput: ({
    name,
    ariaLabel,
  }: {
    name: string;
    ariaLabel: string;
  }) => <input name={name} aria-label={ariaLabel} />,
}));
vi.mock("./instant-search-switch", () => ({ InstantSearchSwitch: () => null }));
vi.mock("./search-builder-actions", () => ({ SearchActions: () => null }));
vi.mock("./search-sort-tag", () => ({
  SearchSortTag: () => <span>Sort</span>,
}));
vi.mock("./sort-select", () => ({ SortSection: () => null }));
vi.mock("@/components/ui-primitives/collapsible", () => ({
  Collapsible: ({ children }: { children: ReactNode }) => children,
  CollapsibleTrigger: (props: React.ComponentProps<"button">) => (
    <button {...props} />
  ),
  CollapsibleContent: ({ children }: { children: ReactNode }) => children,
}));

afterEach(() => {
  cleanup();
  runtime.initialOpen = false;
});

test("keeps the query runtime deferred until selecting a root entry or opening the builder", async () => {
  const { container } = render(<SearchQueryBuilder />);
  expect(runtime.loaded).toBe(false);
  expect(screen.getByRole("button", { name: "Show builder" })).toBeTruthy();

  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "test" }));
    await import("./search-query-editor");
  });
  await waitFor(() =>
    expect(
      container.querySelector('[data-rule-group-id="root"]'),
    ).not.toBeNull(),
  );
  expect(runtime.loaded).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Show builder" }));
  expect(screen.getByRole("button", { name: "Hide builder" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Hide builder" }));
  expect(container.querySelector('[data-rule-group-id="root"]')).toBeNull();
});

test("loads the editor when the builder is initially open from route state", async () => {
  runtime.initialOpen = true;
  const { container } = render(<SearchQueryBuilder />);
  expect(screen.getByRole("button", { name: "Hide builder" })).toBeTruthy();
  await waitFor(() =>
    expect(
      container.querySelector('[data-rule-group-id="root"]'),
    ).not.toBeNull(),
  );
});
