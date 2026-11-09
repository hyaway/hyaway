// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  useReviewDirectionFileIds,
  useReviewQueueActions,
} from "./review-queue-store";

afterEach(() => {
  cleanup();
  renderHook(useReviewQueueActions).result.current.clearQueue();
  cleanup();
});
test("projects decision-group IDs in review order and reacts to a replaced queue", () => {
  const actions = renderHook(useReviewQueueActions).result.current;
  act(() => {
    actions.setQueue([42, 43, 44]);
    for (const [fileId, direction] of [
      [42, "left"],
      [43, "right"],
      [44, "left"],
    ] as const) {
      actions.recordAction({
        fileId,
        direction,
        fileAction: "skip",
        restore: { fileState: null },
      });
    }
  });
  const group = renderHook(useReviewDirectionFileIds, { initialProps: "left" });
  expect(group.result.current).toEqual([42, 44]);
  group.rerender("right");
  expect(group.result.current).toEqual([43]);
  group.rerender("unknown");
  expect(group.result.current).toEqual([]);
  group.rerender("left");
  act(() => actions.setQueue([100]));
  expect(group.result.current).toEqual([]);
});
