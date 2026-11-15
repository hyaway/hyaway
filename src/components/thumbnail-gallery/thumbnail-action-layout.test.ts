// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { getThumbnailActionLayout } from "./thumbnail-action-layout";
import type { ThumbnailActionBinding } from "@/stores/thumbnail-interaction-settings-store";

const buttons: Array<ThumbnailActionBinding> = Array.from(
  { length: 10 },
  (_, index) => ({
    id: String(index),
    trigger: "button",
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

test("unassigned actions consume no slots and never enter overflow", () => {
  const none: ThumbnailActionBinding = {
    id: "none",
    trigger: "button",
    action: { type: "none" },
  };
  const layout = getThumbnailActionLayout(
    [none, ...buttons.slice(0, 2), none],
    100,
  );
  expect(layout.visibleButtons).toEqual(buttons.slice(0, 2));
  expect(layout.showOverflow).toBe(false);
});

test("primary and secondary bindings never consume the visual button budget", () => {
  const layout = getThumbnailActionLayout(
    [
      { id: "primary", trigger: "primary", action: { type: "open" } },
      {
        id: "secondary",
        trigger: "secondary",
        action: { type: "contextMenu" },
      },
      buttons[0],
    ],
    52,
  );
  expect(layout.visibleButtons).toEqual([buttons[0]]);
  expect(layout.showOverflow).toBe(false);
});
