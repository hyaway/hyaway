// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, vi } from "vitest";
import {
  executeSecondaryTagActions,
  getReviewUndoTagOperations,
} from "./review-tag-actions";
import type { FileTagBatchExecutor } from "@/lib/file-tag-operations";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";

const add = {
  id: "add",
  actionType: "tag",
  type: "add",
  serviceKey: "local",
  tag: "reviewed",
} satisfies ValidSecondarySwipeAction;
const remove = {
  id: "remove",
  actionType: "tag",
  type: "remove",
  serviceKey: "local",
  tag: "old",
} satisfies ValidSecondarySwipeAction;
const rating = {
  id: "rating",
  actionType: "rating",
  type: "setLike",
  serviceKey: "favorite",
  value: true,
} satisfies ValidSecondarySwipeAction;

test("translates bindings to one batch and captures only known prior states", () => {
  const execute = vi.fn<FileTagBatchExecutor>().mockReturnValue({
    status: "dispatched",
    completion: Promise.resolve({ status: "succeeded" }),
    changes: [
      {
        operation: { type: "add", serviceKey: "local", tag: "reviewed" },
        previousHasTag: false,
      },
      {
        operation: { type: "remove", serviceKey: "local", tag: "old" },
        previousHasTag: undefined,
      },
    ],
  });
  expect(
    executeSecondaryTagActions([add, rating, remove], 42, execute),
  ).toEqual([{ serviceKey: "local", tag: "reviewed", actionType: "add" }]);
  expect(execute).toHaveBeenCalledExactlyOnceWith(
    [
      { type: "add", serviceKey: "local", tag: "reviewed" },
      { type: "remove", serviceKey: "local", tag: "old" },
    ],
    42,
  );
});

test.each([
  { status: "unchanged" as const },
  {
    status: "unavailable" as const,
    reason: "pending" as const,
    message: "Pending",
  },
])("does not capture inverses for %j", (result) => {
  const execute = vi.fn<FileTagBatchExecutor>().mockReturnValue(result);
  expect(executeSecondaryTagActions([add], 42, execute)).toEqual([]);
});

test("does not invoke tag execution for rating-only bindings", () => {
  const execute = vi.fn<FileTagBatchExecutor>();
  expect(executeSecondaryTagActions([rating], 42, execute)).toEqual([]);
  expect(execute).not.toHaveBeenCalled();
});

test("Undo translates stored actions to explicit inverses", () => {
  expect(
    getReviewUndoTagOperations([
      { actionType: "add", serviceKey: "local", tag: "reviewed" },
      { actionType: "remove", serviceKey: "local", tag: "old" },
    ]),
  ).toEqual([
    { type: "remove", serviceKey: "local", tag: "reviewed" },
    { type: "add", serviceKey: "local", tag: "old" },
  ]);
});
