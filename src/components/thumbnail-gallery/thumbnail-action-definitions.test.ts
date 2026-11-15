// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  isThumbnailActionType,
  isThumbnailButtonActionType,
} from "./thumbnail-action-definitions";

test("exposes configurable click and command actions but not menu-only utilities", () => {
  for (const type of [
    "none",
    "open",
    "contextMenu",
    "rating",
    "tag",
    "openInNewTab",
    "download",
    "openOriginal",
    "openThumbnail",
    "archive",
    "trash",
    "scratchpad",
    "newReview",
    "addToReview",
    "hideFromView",
  ]) {
    expect(isThumbnailActionType(type)).toBe(true);
  }
  expect(isThumbnailActionType("clearViews")).toBe(false);
  expect(isThumbnailActionType("clearViewtime")).toBe(false);
  expect(Object.keys(THUMBNAIL_ACTION_DEFINITIONS)).toHaveLength(15);
});

test("quick-action choices exclude unassigned and menu-opening behaviors", () => {
  expect(isThumbnailButtonActionType("open")).toBe(true);
  expect(isThumbnailButtonActionType("archive")).toBe(true);
  expect(isThumbnailButtonActionType("none")).toBe(false);
  expect(isThumbnailButtonActionType("contextMenu")).toBe(false);
  expect(isThumbnailButtonActionType("clearViews")).toBe(false);
});

test.each([
  undefined,
  null,
  "",
  "unknown",
  "toString",
  "unarchive",
  "undelete",
  {},
  4,
])("does not accept an invalid action choice: %j", (value) =>
  expect(isThumbnailActionType(value)).toBe(false),
);
