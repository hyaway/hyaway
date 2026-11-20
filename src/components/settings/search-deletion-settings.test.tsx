// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DAY_IN_MS as DAY } from "@/lib/time-constants";
import {
  useSearchKeys,
  useSearchQueriesActions,
} from "@/stores/search-queries-store";
import { useSearchSettingsActions } from "@/stores/search-settings-store";
import { SearchDeletionSettings } from "./search-deletion-settings";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

beforeEach(() => {
  const searches = renderHook(useSearchQueriesActions).result.current;
  const settings = renderHook(useSearchSettingsActions).result.current;
  act(() => {
    searches.deleteAllSavedSearches();
    settings.reset();
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("groups three deletion actions and hidden deletion preserves pinned, opened, and edited searches", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  let old = "";
  let pinned = "";
  let opened = "";
  let edited = "";
  act(() => {
    old = searches.createSearchEntry("Old");
    pinned = searches.createSearchEntry("Pinned");
    opened = searches.createSearchEntry("Opened");
    edited = searches.createSearchEntry("Edited");
    searches.setSearchPinned(pinned, true);
    now.mockReturnValue(10 * DAY);
    searches.markSearchOpened(opened);
    searches.setSearchDisplayName(edited, "Recently edited");
    now.mockReturnValue(31 * DAY);
  });
  render(<SearchDeletionSettings />);
  const keys = renderHook(useSearchKeys);
  expect(screen.getByRole("heading", { name: "Delete searches" })).toBeTruthy();
  expect(screen.getAllByRole("button")).toHaveLength(3);
  fireEvent.click(
    screen.getByRole("button", { name: "Delete hidden searches" }),
  );
  expect(keys.result.current).toHaveLength(3);
  expect(keys.result.current).toEqual(
    expect.arrayContaining([pinned, opened, edited]),
  );
  expect(
    JSON.parse(localStorage.getItem("hyaway-search-queries")!).state.entries[
      old
    ],
  ).toBeUndefined();
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Delete hidden searches",
    }).disabled,
  ).toBe(true);

  fireEvent.click(
    screen.getByRole("button", { name: "Delete unpinned searches" }),
  );
  expect(keys.result.current).toEqual([pinned]);
  fireEvent.click(
    screen.getByRole("button", { name: "Delete all saved searches" }),
  );
  expect(keys.result.current).toEqual([]);
});

test("disables hidden deletion when hiding is disabled without disabling unpinned deletion", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(DAY);
  const searches = renderHook(useSearchQueriesActions).result.current;
  const settings = renderHook(useSearchSettingsActions).result.current;
  act(() => {
    searches.createSearchEntry("Old");
    settings.setHideUnpinnedSearchesAfterMs(null);
    now.mockReturnValue(100 * DAY);
  });
  render(<SearchDeletionSettings />);
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Delete hidden searches",
    }).disabled,
  ).toBe(true);
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Delete unpinned searches",
    }).disabled,
  ).toBe(false);
});
