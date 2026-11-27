// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { isStandalonePwa, useIsStandalonePwa } from "./use-is-standalone-pwa";

function stubMatchMedia(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<() => void>();

  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        return query === "(display-mode: standalone)" ? matches : false;
      },
      media: query,
      addEventListener: (_event: string, listener: () => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_event: string, listener: () => void) => {
        listeners.delete(listener);
      },
    })),
  );

  return {
    setMatches(next: boolean) {
      matches = next;
      for (const listener of listeners) listener();
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window.navigator as Navigator & { standalone?: boolean }).standalone;
});

test("returns false when matchMedia is unavailable and navigator.standalone is unset", () => {
  expect(isStandalonePwa()).toBe(false);
  const { result } = renderHook(() => useIsStandalonePwa());
  expect(result.current).toBe(false);
});

test("detects standalone mode via matchMedia and reacts to display-mode changes", () => {
  const media = stubMatchMedia(false);
  const { result } = renderHook(() => useIsStandalonePwa());
  expect(result.current).toBe(false);

  act(() => {
    media.setMatches(true);
  });
  expect(result.current).toBe(true);

  act(() => {
    media.setMatches(false);
  });
  expect(result.current).toBe(false);
});

test("detects iOS Safari standalone mode via navigator.standalone", () => {
  stubMatchMedia(false);
  Object.defineProperty(window.navigator, "standalone", {
    configurable: true,
    value: true,
  });

  expect(isStandalonePwa()).toBe(true);
  const { result } = renderHook(() => useIsStandalonePwa());
  expect(result.current).toBe(true);
});
