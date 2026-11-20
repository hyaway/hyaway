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
import { DAY_IN_MS } from "@/lib/time-constants";
import {
  useDeleteHiddenSearchesAfterMs,
  useHideUnpinnedSearchesAfterMs,
  useSearchSettingsActions,
} from "@/stores/search-settings-store";
import { SearchRetentionSettings } from "./search-retention-settings";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

beforeEach(() => {
  const settings = renderHook(useSearchSettingsActions).result.current;
  act(() => settings.reset());
});
afterEach(cleanup);

test.each([0, 1])(
  "slider %i uses its maximum for Never and the previous step for 30 days",
  (index) => {
    render(<SearchRetentionSettings />);
    const durations = renderHook(() => [
      useHideUnpinnedSearchesAfterMs(),
      useDeleteHiddenSearchesAfterMs(),
    ]);
    const slider = screen.getAllByRole("slider", { hidden: true })[index];
    fireEvent.keyDown(slider, { key: "End" });
    fireEvent.keyUp(slider, { key: "End" });
    expect(durations.result.current[index]).toBeNull();
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    fireEvent.keyUp(slider, { key: "ArrowLeft" });
    expect(durations.result.current[index]).toBe(30 * DAY_IN_MS);
    expect(slider.getAttribute("aria-valuenow")).toBe("30");
  },
);
