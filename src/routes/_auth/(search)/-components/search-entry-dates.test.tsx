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
import { Button } from "@/components/ui-primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { DAY_IN_MS } from "@/lib/time-constants";
import { formatRelativeTimeCompact } from "@/lib/format-utils";
import { useSearchSettingsActions } from "@/stores/search-settings-store";
import { SearchEntryDates } from "./search-entry-dates";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

const now = Date.UTC(2026, 10, 19, 12);
const entry = {
  createdAt: now - 10 * DAY_IN_MS,
  lastOpenedAt: now - 2 * 60 * 60 * 1000,
  modifiedAt: now - 3 * DAY_IN_MS,
  pinned: false,
};

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(now);
  const settings = renderHook(useSearchSettingsActions).result.current;
  act(() => settings.reset());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("reveals read-only date rows only when the dropdown opens", async () => {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button>Search actions</Button>} />
      <DropdownMenuContent>
        <DropdownMenuItem>Delete</DropdownMenuItem>
        <DropdownMenuSeparator />
        <SearchEntryDates entry={entry} />
      </DropdownMenuContent>
    </DropdownMenu>,
  );
  expect(screen.queryByText("Last opened")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Search actions" }));
  await screen.findByText("Last opened");

  expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  expect(screen.getAllByRole("term")).toHaveLength(3);
  expectTimestamp("Created", entry.createdAt);
  expectTimestamp("Last opened", entry.lastOpenedAt);
  expectTimestamp("Last edited", entry.modifiedAt);
});

test.each([
  { lastOpenedAt: now - DAY_IN_MS, modifiedAt: now - 2 * DAY_IN_MS },
  { lastOpenedAt: now - 2 * DAY_IN_MS, modifiedAt: now - DAY_IN_MS },
])(
  "derives a hidden search's deletion date from the newer opening or edit: %j",
  (timestamps) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    act(() => {
      settings.setHideUnpinnedSearchesAfterMs(DAY_IN_MS);
      settings.setDeleteHiddenSearchesAfterMs(7 * DAY_IN_MS);
    });
    render(<SearchEntryDates entry={{ ...entry, ...timestamps }} />);

    expect(screen.getAllByRole("term")).toHaveLength(4);
    expectTimestamp("Will delete", now + 7 * DAY_IN_MS);
  },
);

test("shows a deletion date only after the search reaches the hiding boundary", () => {
  const settings = renderHook(useSearchSettingsActions).result.current;
  act(() => {
    settings.setHideUnpinnedSearchesAfterMs(DAY_IN_MS);
    settings.setDeleteHiddenSearchesAfterMs(2 * DAY_IN_MS);
  });
  const hideAt = entry.lastOpenedAt + DAY_IN_MS;
  vi.mocked(Date.now).mockReturnValue(hideAt - 1);
  const { unmount } = render(<SearchEntryDates entry={entry} />);
  expect(screen.getAllByRole("term")).toHaveLength(3);
  expect(screen.queryByText("Will delete")).toBeNull();
  unmount();

  vi.mocked(Date.now).mockReturnValue(hideAt);
  render(<SearchEntryDates entry={entry} />);
  expect(screen.getAllByRole("term")).toHaveLength(4);
  expectTimestamp("Will delete", hideAt + 2 * DAY_IN_MS);
});

test.each([1, 5])(
  "shows static Soon when deletion is due after %i days",
  (days) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    act(() => settings.setDeleteHiddenSearchesAfterMs(days * DAY_IN_MS));
    render(
      <SearchEntryDates
        entry={{
          ...entry,
          lastOpenedAt: now - 40 * DAY_IN_MS,
          modifiedAt: now - 35 * DAY_IN_MS,
        }}
      />,
    );
    const value = screen.getByText("Will delete").nextElementSibling;
    expect(value?.textContent).toBe("Soon");
    expect(value?.querySelector("time")).toBeNull();
  },
);

test.each(["pinned", "hiding-disabled"])(
  "omits the deletion date when %s",
  (mode) => {
    const settings = renderHook(useSearchSettingsActions).result.current;
    act(() => {
      settings.setDeleteHiddenSearchesAfterMs(DAY_IN_MS);
      if (mode === "hiding-disabled") {
        settings.setHideUnpinnedSearchesAfterMs(null);
      }
    });
    render(
      <SearchEntryDates entry={{ ...entry, pinned: mode === "pinned" }} />,
    );
    expect(screen.getAllByRole("term")).toHaveLength(3);
    expect(screen.queryByText("Will delete")).toBeNull();
    expect(screen.queryByText("Hides")).toBeNull();
    expect(screen.queryByText("Hidden")).toBeNull();
  },
);

test("omits the deletion date when automatic deletion is disabled", () => {
  render(
    <SearchEntryDates
      entry={{
        ...entry,
        lastOpenedAt: now - 40 * DAY_IN_MS,
        modifiedAt: now - 35 * DAY_IN_MS,
      }}
    />,
  );
  expect(screen.getAllByRole("term")).toHaveLength(3);
  expect(screen.queryByText("Will delete")).toBeNull();
});

function expectTimestamp(label: string, timestamp: number) {
  const time = screen
    .getByText(label)
    .nextElementSibling?.querySelector("time");
  expect(time?.getAttribute("datetime")).toBe(
    new Date(timestamp).toISOString(),
  );
  expect(time?.getAttribute("aria-label")).toBeTruthy();
  expect(time?.textContent).toBe(formatRelativeTimeCompact(timestamp));
}
