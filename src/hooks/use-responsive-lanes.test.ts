// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useResponsiveLanes } from "./use-responsive-lanes";

let notifyResize: (target: Element, width: number) => void;

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class implements ResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        notifyResize = (target, width) =>
          callback(
            [
              {
                target,
                contentRect: new DOMRectReadOnly(0, 0, width, 0),
                borderBoxSize: [],
                contentBoxSize: [],
                devicePixelContentBoxSize: [],
              },
            ],
            this,
          );
      }

      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each([
  { containerWidth: 623, minLanes: 1, itemCount: 20, lanes: 2 },
  { containerWidth: 624, minLanes: 1, itemCount: 20, lanes: 3 },
  { containerWidth: 1000, minLanes: 1, itemCount: 1, lanes: 1 },
  { containerWidth: 300, minLanes: 3, itemCount: 20, lanes: 3 },
])(
  "removes the trailing gap at $containerWidth px while retaining $lanes lanes",
  ({ containerWidth, minLanes, itemCount, lanes }) => {
    const container = document.createElement("div");
    Object.defineProperty(container, "clientWidth", { value: containerWidth });
    const gap = 8;
    const { result } = renderHook(() =>
      useResponsiveLanes({
        containerRef: { current: container },
        defaultWidth: 200,
        itemCount,
        minLanes,
        maxLanes: 10,
        expandImages: true,
        horizontalGap: gap,
      }),
    );

    expect(result.current.lanes).toBe(lanes);
    const rightEdge =
      ((containerWidth + gap) * (lanes - 1)) / lanes + result.current.width;
    expect(containerWidth - rightEdge).toBeGreaterThanOrEqual(0);
    expect(containerWidth - rightEdge).toBeLessThan(1);
  },
);

test("preserves fixed thumbnail widths and lane selection", () => {
  const container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { value: 624 });
  const { result } = renderHook(() =>
    useResponsiveLanes({
      containerRef: { current: container },
      defaultWidth: 200,
      itemCount: 20,
      minLanes: 1,
      maxLanes: 10,
      expandImages: false,
      horizontalGap: 8,
    }),
  );

  expect(result.current).toMatchObject({ width: 200, lanes: 3 });
});

test("commits pixel lane positions, widths, and lane counts together after resize settles", () => {
  vi.useFakeTimers();
  const container = document.createElement("div");
  Object.defineProperty(container, "clientWidth", { value: 624 });
  const containerRef = { current: container };
  const { result } = renderHook(() =>
    useResponsiveLanes({
      containerRef,
      defaultWidth: 200,
      itemCount: 20,
      minLanes: 1,
      maxLanes: 10,
      expandImages: true,
      horizontalGap: 8,
    }),
  );
  const initialLayout = result.current;
  expect(initialLayout).toEqual({
    width: 202,
    lanes: 3,
    laneStride: 632 / 3,
  });

  act(() => {
    notifyResize(container, 800);
    vi.advanceTimersByTime(25);
    notifyResize(container, 1000);
    vi.advanceTimersByTime(49);
  });
  expect(result.current).toEqual(initialLayout);

  act(() => vi.advanceTimersByTime(1));
  expect(result.current).toEqual({
    width: 244,
    lanes: 4,
    laneStride: 252,
  });
});
