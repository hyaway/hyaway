// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useBlurhashReveal } from "./use-blurhash-reveal";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup({ cached = false, ready = false, enabled = true } = {}) {
  const image = document.createElement("img");
  Object.defineProperties(image, {
    complete: { value: cached },
    naturalWidth: { value: cached ? 1000 : 0 },
  });
  const props = {
    source: "/first.webp",
    ready,
    enabled,
    imageRef: { current: image },
  };
  return {
    ...renderHook(useBlurhashReveal, { initialProps: props }),
    props,
  };
}

test("dissolves a cold blurhash for exactly 100 ms once the image is ready", () => {
  const { result, props, rerender } = setup();
  expect(result.current).toEqual({
    visible: true,
    covering: true,
    fading: false,
  });
  act(() => vi.advanceTimersByTime(500));
  expect(result.current.fading).toBe(false);
  rerender({ ...props, ready: true });
  expect(result.current).toEqual({
    visible: true,
    covering: true,
    fading: true,
  });
  act(() => vi.advanceTimersByTime(99));
  expect(result.current.visible).toBe(true);
  act(() => vi.advanceTimersByTime(1));
  expect(result.current.visible).toBe(false);
});

test("never displays a blurhash for a cached image while a repeated decode is pending", () => {
  const { result, props, rerender } = setup({ cached: true });
  expect(result.current).toEqual({
    visible: false,
    covering: false,
    fading: false,
  });
  rerender({ ...props, ready: true });
  expect(result.current.visible).toBe(false);
  expect(vi.getTimerCount()).toBe(0);
});

test.each([{ ready: true }, { enabled: false }])(
  "does not animate predecoded detail or missing blurhash: %o",
  (options) => {
    const { result, props, rerender } = setup(options);
    expect(result.current.covering).toBe(false);
    rerender({ ...props, ready: true });
    expect(result.current.visible).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  },
);

test("cancels a stale dissolve when the source changes", () => {
  const { result, props, rerender } = setup();
  rerender({ ...props, ready: true });
  act(() => vi.advanceTimersByTime(50));
  const next = {
    ...props,
    source: "/next.webp",
    imageRef: { current: document.createElement("img") },
  };
  Object.defineProperty(next.imageRef.current, "complete", { value: false });
  rerender(next);
  act(() => vi.advanceTimersByTime(50));
  expect(result.current).toEqual({
    visible: true,
    covering: true,
    fading: false,
  });
  rerender({ ...next, ready: true });
  act(() => vi.advanceTimersByTime(100));
  expect(result.current.visible).toBe(false);
});

test("does not cover an already displayed image during a source upgrade on the same element", () => {
  const { result, props, rerender } = setup();
  rerender({ ...props, ready: true });
  act(() => vi.advanceTimersByTime(100));
  rerender({ ...props, source: "/higher-quality.webp" });
  expect(result.current.covering).toBe(false);
  rerender({ ...props, source: "/higher-quality.webp", ready: true });
  expect(result.current.visible).toBe(false);
});

test("releases its pending animation timer when unmounted", () => {
  const { props, rerender, unmount } = setup();
  rerender({ ...props, ready: true });
  expect(vi.getTimerCount()).toBe(1);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
