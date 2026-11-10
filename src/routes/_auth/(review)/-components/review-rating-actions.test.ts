// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, vi } from "vitest";
import { executeSecondaryRatingActions } from "./review-rating-actions";
import type { RatingExecutor } from "@/lib/file-rating-operations";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";

describe("Review rating composition", () => {
  it.each([
    [
      {
        id: "like",
        actionType: "rating",
        type: "setLike",
        serviceKey: "likes",
        value: true,
      },
      { type: "set", serviceKey: "likes", value: true },
    ],
    [
      {
        id: "dislike",
        actionType: "rating",
        type: "setLike",
        serviceKey: "likes",
        value: false,
      },
      { type: "set", serviceKey: "likes", value: false },
    ],
    [
      {
        id: "clear",
        actionType: "rating",
        type: "setLike",
        serviceKey: "likes",
        value: null,
      },
      { type: "set", serviceKey: "likes", value: null },
    ],
    [
      {
        id: "stars",
        actionType: "rating",
        type: "setNumerical",
        serviceKey: "stars",
        value: 4,
      },
      { type: "set", serviceKey: "stars", value: 4 },
    ],
    [
      {
        id: "delta",
        actionType: "rating",
        type: "incDecDelta",
        serviceKey: "count",
        delta: -1,
      },
      { type: "adjust", serviceKey: "count", delta: -1 },
    ],
  ] satisfies Array<[ValidSecondarySwipeAction, object]>)(
    "translates %j without implementing rating semantics",
    (action, operation) => {
      const execute = vi.fn<RatingExecutor>().mockReturnValue({
        status: "dispatched",
        previousValue: 2,
        completion: Promise.resolve({ status: "succeeded" }),
      });
      expect(
        executeSecondaryRatingActions([action], 42, { count: 2 }, execute),
      ).toEqual([
        {
          serviceKey: action.serviceKey,
          actionType: action.type,
          previousValue: 2,
        },
      ]);
      expect(execute).toHaveBeenCalledExactlyOnceWith(operation, {
        file_id: 42,
        ratings: { count: 2 },
      });
    },
  );

  it("records neither refused/no-op operations nor unknown previous values", () => {
    const action = {
      id: "like",
      actionType: "rating",
      type: "setLike",
      serviceKey: "likes",
      value: true,
    } satisfies ValidSecondarySwipeAction;
    const execute = vi
      .fn<RatingExecutor>()
      .mockReturnValueOnce({ status: "unchanged" })
      .mockReturnValueOnce({
        status: "unavailable",
        reason: "missing-permission",
        message: "No permission",
      })
      .mockReturnValueOnce({
        status: "dispatched",
        previousValue: undefined,
        completion: Promise.resolve({ status: "succeeded" }),
      });
    for (let i = 0; i < 3; i++) {
      expect(
        executeSecondaryRatingActions([action], 42, undefined, execute),
      ).toEqual([]);
    }
  });

  it("does not send tag actions to the rating executor", () => {
    const execute = vi.fn<RatingExecutor>();
    const action = {
      id: "tag",
      actionType: "tag",
      type: "add",
      serviceKey: "tags",
      tag: "reviewed",
    } satisfies ValidSecondarySwipeAction;
    expect(
      executeSecondaryRatingActions([action], 42, undefined, execute),
    ).toEqual([]);
    expect(execute).not.toHaveBeenCalled();
  });
});
