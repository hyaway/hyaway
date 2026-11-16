// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { isQuickActionType } from "./quick-actions";

test("quick-action choices exclude unassigned, menu, and multi-file review actions", () => {
  expect(isQuickActionType("open")).toBe(true);
  expect(isQuickActionType("archive")).toBe(true);
  expect(isQuickActionType("none")).toBe(false);
  expect(isQuickActionType("contextMenu")).toBe(false);
  expect(isQuickActionType("newReview")).toBe(false);
  expect(isQuickActionType("addToReview")).toBe(false);
  expect(isQuickActionType("clearViews")).toBe(false);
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
  expect(isQuickActionType(value)).toBe(false),
);
