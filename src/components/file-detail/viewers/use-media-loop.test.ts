// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import { useMediaLoop } from "./use-media-loop";

beforeEach(() => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.reset());
});

afterEach(cleanup);

test("initializes from mediaStartLooped and toggles locally without mutating the store", () => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  const { result } = renderHook(() => useMediaLoop(1));

  expect(result.current.loop).toBe(true);

  act(() => actions.setMediaStartLooped(false));
  expect(result.current.loop).toBe(true);

  act(() => result.current.toggleLoop());
  expect(result.current.loop).toBe(false);

  act(() => result.current.toggleLoop());
  expect(result.current.loop).toBe(true);
});

test("re-initializes from mediaStartLooped when fileId changes", () => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  const { result, rerender } = renderHook(({ id }) => useMediaLoop(id), {
    initialProps: { id: 1 },
  });

  expect(result.current.loop).toBe(true);
  act(() => actions.setMediaStartLooped(false));
  expect(result.current.loop).toBe(true);

  rerender({ id: 2 });
  expect(result.current.loop).toBe(false);

  act(() => actions.setMediaStartLooped(true));
  expect(result.current.loop).toBe(false);
});

test("starts unlooped when mediaStartLooped is false", () => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.setMediaStartLooped(false));

  const { result } = renderHook(() => useMediaLoop(1));
  expect(result.current.loop).toBe(false);
});
