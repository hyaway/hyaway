// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { getThumbnailActionLayout } from "./thumbnail-action-layout";
import type { ThumbnailActionButton } from "@/stores/thumbnail-interaction-settings-store";

const buttons: Array<ThumbnailActionButton> = Array.from(
  { length: 10 },
  (_, index) => ({
    id: String(index),
    action: { type: "open" },
  }),
);

test.each([
  [0, 0],
  [51, 0],
  [52, 1],
  [99, 1],
  [100, 2],
  [147, 2],
  [148, 3],
  [195, 3],
  [196, 4],
])("fits the exact number of 44px targets at width %i", (width, slots) => {
  const layout = getThumbnailActionLayout(buttons, width);
  expect(layout.visibleButtons).toEqual(
    buttons.slice(0, Math.max(0, slots - 1)),
  );
  expect(layout.overflowButtons).toEqual(buttons.slice(Math.max(0, slots - 1)));
  expect(layout.showOverflow).toBe(slots > 0);
});

test("does not reserve overflow space when all actions fit exactly", () => {
  const layout = getThumbnailActionLayout(buttons.slice(0, 2), 100);
  expect(layout.visibleButtons).toEqual(buttons.slice(0, 2));
  expect(layout.overflowButtons).toEqual([]);
  expect(layout.showOverflow).toBe(false);
});

test("has no arbitrary visible or configured action limit", () => {
  const layout = getThumbnailActionLayout(buttons, 1000);
  expect(layout.visibleButtons).toEqual(buttons);
  expect(layout.showOverflow).toBe(false);
});

test("an empty button list has no visible controls or overflow menu", () => {
  const layout = getThumbnailActionLayout([], 100);
  expect(layout.visibleButtons).toEqual([]);
  expect(layout.overflowButtons).toEqual([]);
  expect(layout.showOverflow).toBe(false);
});

test("menu-only display hides all assigned actions regardless of width", () => {
  expect(getThumbnailActionLayout(buttons, 200, "menu")).toEqual({
    visibleButtons: [],
    overflowButtons: buttons,
    showOverflow: true,
  });
});
