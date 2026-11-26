// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  getThumbnailActionFooterHeight,
  getThumbnailActionLayout,
} from "./thumbnail-action-layout";
import type { QuickActionButton } from "@/lib/quick-actions";

const buttons: Array<QuickActionButton> = Array.from(
  { length: 10 },
  (_, index) => ({
    id: String(index),
    action: { type: "open" },
  }),
);

test.each(["hover-overlay-bottom", "overlay-bottom"] as const)(
  "%s fits actions and overflow into 44px slots",
  (mode) => {
    for (const [width, slots] of [
      [0, 0],
      [43, 0],
      [44, 1],
      [88, 2],
      [220, 5],
      [1000, 5],
    ]) {
      const layout = getThumbnailActionLayout(buttons, width, mode);
      expect(layout.visibleButtons).toEqual(
        buttons.slice(0, Math.max(0, slots - 1)),
      );
      expect(layout.overflowButtons).toEqual(
        buttons.slice(Math.max(0, slots - 1)),
      );
      expect(layout.showOverflow).toBe(slots > 0);
      expect(layout.isCombined).toBe(false);
    }
    expect(getThumbnailActionLayout(buttons.slice(0, 2), 88, mode)).toEqual({
      visibleButtons: buttons.slice(0, 2),
      overflowButtons: [],
      showOverflow: false,
      isCombined: false,
    });
  },
);

test.each([
  [0, 0],
  [43, 0],
  [44, 1],
  [87, 1],
  [88, 2],
  [131, 2],
  [132, 3],
  [175, 3],
  [176, 4],
  [219, 4],
  [220, 5],
  [1000, 5],
])("fits edge-to-edge 44px slots at width %i", (width, slots) => {
  const layout = getThumbnailActionLayout(buttons, width);
  expect(layout.visibleButtons).toEqual(
    buttons.slice(0, Math.max(0, slots - 1)),
  );
  expect(layout.overflowButtons).toEqual(buttons.slice(Math.max(0, slots - 1)));
  expect(layout.showOverflow).toBe(slots > 0);
});

test("does not reserve overflow space when all actions fit exactly", () => {
  const layout = getThumbnailActionLayout(buttons.slice(0, 2), 88);
  expect(layout.visibleButtons).toEqual(buttons.slice(0, 2));
  expect(layout.overflowButtons).toEqual([]);
  expect(layout.showOverflow).toBe(false);
});

test("caps a wide row at five slots including overflow without truncating configured actions", () => {
  const layout = getThumbnailActionLayout(buttons, 1000);
  expect(layout.visibleButtons).toEqual(buttons.slice(0, 4));
  expect(layout.overflowButtons).toEqual(buttons.slice(4));
  expect(layout.showOverflow).toBe(true);
});

test("shows exactly five actions without overflow when they fit", () => {
  expect(getThumbnailActionLayout(buttons.slice(0, 5), 220)).toEqual({
    visibleButtons: buttons.slice(0, 5),
    overflowButtons: [],
    showOverflow: false,
    isCombined: false,
  });
});

test("reserves height only for a footer with renderable controls", () => {
  expect(getThumbnailActionFooterHeight(buttons, 44, "footer-below")).toBe(44);
  expect(getThumbnailActionFooterHeight(buttons, 43, "footer-below")).toBe(0);
  expect(
    getThumbnailActionFooterHeight(buttons, 43, "footer-below-combined"),
  ).toBe(44);
  expect(getThumbnailActionFooterHeight([], 200, "footer-below")).toBe(0);
  expect(getThumbnailActionFooterHeight([], 200, "footer-below-combined")).toBe(
    0,
  );
  for (const mode of [
    "hover-overlay-bottom",
    "hover-overlay-bottom-combined",
    "overlay-bottom",
    "overlay-bottom-combined",
    "button-combined",
    "hidden",
  ] as const) {
    expect(getThumbnailActionFooterHeight(buttons, 200, mode)).toBe(0);
  }
});

test("reserves a touch-sized action strip only when the info footer and actions are visible", () => {
  expect(
    getThumbnailActionFooterHeight(buttons, 200, "footer-strip-combined"),
  ).toBe(44);
  expect(getThumbnailActionFooterHeight([], 200, "footer-strip-combined")).toBe(
    0,
  );
  expect(
    getThumbnailActionFooterHeight(
      buttons,
      200,
      "footer-strip-combined",
      false,
    ),
  ).toBe(0);
});

test.each([
  "footer-below-combined",
  "hover-overlay-bottom-combined",
  "overlay-bottom-combined",
  "footer-strip-combined",
  "button-combined",
] as const)(
  "%s keeps all actions in one menu, including a lone action on a narrow tile",
  (mode) => {
    for (const assigned of [buttons, buttons.slice(0, 1), []]) {
      expect(getThumbnailActionLayout(assigned, 24, mode)).toEqual({
        visibleButtons: [],
        overflowButtons: assigned,
        showOverflow: assigned.length > 0,
        isCombined: true,
      });
    }
  },
);

test("an empty button list has no visible controls or overflow menu", () => {
  const layout = getThumbnailActionLayout([], 100);
  expect(layout.visibleButtons).toEqual([]);
  expect(layout.overflowButtons).toEqual([]);
  expect(layout.showOverflow).toBe(false);
});

test("hidden suppresses all controls without reserving any actions for overflow", () => {
  expect(getThumbnailActionLayout(buttons, 1000, "hidden")).toEqual({
    visibleButtons: [],
    overflowButtons: [],
    showOverflow: false,
    isCombined: false,
  });
});
