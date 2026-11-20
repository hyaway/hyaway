// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { startTransition } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useAfterPaintValue } from "./use-after-paint-value";

const frames = new Map<number, FrameRequestCallback>();
let nextFrame = 0;

beforeEach(() => {
  frames.clear();
  nextFrame = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) =>
    frames.delete(frame),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function paintFrame() {
  act(() => {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(performance.now());
  });
}

test("holds initial content through a paint opportunity, including transition updates", () => {
  const { result, rerender } = renderHook(
    ({ value }) => useAfterPaintValue(value),
    { initialProps: { value: "first" } },
  );
  expect(result.current).toBeNull();
  paintFrame();
  expect(result.current).toBeNull();
  paintFrame();
  expect(result.current).toBe("first");

  act(() => {
    startTransition(() => rerender({ value: "second" }));
  });
  expect(result.current).toBe("first");
  paintFrame();
  expect(result.current).toBe("first");
  paintFrame();
  expect(result.current).toBe("second");
});

test("cancels superseded content instead of mounting an intermediate file", () => {
  const { result, rerender } = renderHook(
    ({ value }) => useAfterPaintValue(value),
    { initialProps: { value: 1 } },
  );
  paintFrame();
  rerender({ value: 2 });
  paintFrame();
  expect(result.current).toBeNull();
  paintFrame();
  expect(result.current).toBe(2);
});

test.each([0, 1])("cancels queued work on unmount after %s frames", (count) => {
  const { unmount } = renderHook(() => useAfterPaintValue(1));
  if (count === 1) paintFrame();
  expect(frames.size).toBe(1);
  unmount();
  expect(frames.size).toBe(0);
});
