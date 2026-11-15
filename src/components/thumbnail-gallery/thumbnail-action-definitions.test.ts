// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  isThumbnailActionType,
} from "./thumbnail-action-definitions";

test("exposes every context-menu operation as a valid action choice", () => {
  for (const type of [
    "none",
    "open",
    "contextMenu",
    "ratings",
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
    "clearViews",
    "clearViewtime",
  ]) {
    expect(isThumbnailActionType(type)).toBe(true);
  }
  expect(Object.keys(THUMBNAIL_ACTION_DEFINITIONS)).toHaveLength(18);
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
