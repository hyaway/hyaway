// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { DAY_IN_MS as DAY } from "./time-constants";
import { isSearchHidden } from "./search-entry-utils";

const entry = { lastOpenedAt: DAY, modifiedAt: DAY, pinned: false };

test("hides searches at the exact age boundary", () => {
  expect(isSearchHidden(entry, 30 * DAY, 31 * DAY - 1)).toBe(false);
  expect(isSearchHidden(entry, 30 * DAY, 31 * DAY)).toBe(true);
});

test("compares raw millisecond durations without converting them to days", () => {
  expect(isSearchHidden(entry, 1500, DAY + 1499)).toBe(false);
  expect(isSearchHidden(entry, 1500, DAY + 1500)).toBe(true);
});

test.each([
  { modifiedAt: 10 * DAY, lastOpenedAt: 20 * DAY },
  { modifiedAt: 20 * DAY, lastOpenedAt: 10 * DAY },
])("uses the more recent opening or edit: %j", (timestamps) => {
  const updated = { ...entry, ...timestamps };
  expect(isSearchHidden(updated, 30 * DAY, 50 * DAY - 1)).toBe(false);
  expect(isSearchHidden(updated, 30 * DAY, 50 * DAY)).toBe(true);
});

test("never hides pinned searches or searches when hiding is disabled", () => {
  expect(isSearchHidden({ ...entry, pinned: true }, 30 * DAY, 100 * DAY)).toBe(
    false,
  );
  expect(isSearchHidden(entry, null, 100 * DAY)).toBe(false);
});
