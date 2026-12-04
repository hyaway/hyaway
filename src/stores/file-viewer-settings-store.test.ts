// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
const key = "hyaway-file-viewer-settings";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(cleanup);

test("adds defaults to existing viewer preferences without importing Review or gallery values", async () => {
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 0,
      state: { startExpanded: true, imageBackground: "checkerboard" },
    }),
  );
  const review = JSON.stringify({ version: 6, state: { renderQuality: 72 } });
  const gallery = JSON.stringify({ version: 1, state: { renderQuality: 40 } });
  localStorage.setItem("hyaway-review-queue", review);
  localStorage.setItem("hyaway-gallery-settings", gallery);
  const store = await import("./file-viewer-settings-store");
  expect(renderHook(store.useFileViewerStartExpanded).result.current).toBe(
    true,
  );
  expect(renderHook(store.useImageBackground).result.current).toBe(
    "checkerboard",
  );
  expect(renderHook(store.useResizeInitialImage).result.current).toBe(true);
  expect(renderHook(store.useInitialPreviewQuality).result.current).toBe(95);
  expect(renderHook(store.useMediaStartLooped).result.current).toBe(true);
  expect(localStorage.getItem("hyaway-review-queue")).toBe(review);
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(gallery);
});

test("persists loading preferences in the existing store and includes them in its existing reset", async () => {
  const store = await import("./file-viewer-settings-store");
  const actions = renderHook(store.useFileViewerSettingsActions).result.current;
  const quality = renderHook(store.useInitialPreviewQuality);
  const resize = renderHook(store.useResizeInitialImage);
  act(() => {
    actions.setInitialPreviewQuality(72);
    actions.setResizeInitialImage(false);
  });
  expect(quality.result.current).toBe(72);
  expect(resize.result.current).toBe(false);
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
  expect(saved.state).toMatchObject({
    initialPreviewQuality: 72,
    resizeInitialImage: false,
  });
  expect(saved.state).not.toHaveProperty("actions");
  act(() => actions.reset());
  expect(quality.result.current).toBe(95);
  expect(resize.result.current).toBe(true);
  expect(localStorage.getItem("hyaway-image-loading-settings")).toBeNull();
});

test("persists and resets mediaStartLooped", async () => {
  const store = await import("./file-viewer-settings-store");
  const actions = renderHook(store.useFileViewerSettingsActions).result.current;
  const loop = renderHook(store.useMediaStartLooped);
  expect(loop.result.current).toBe(true);
  act(() => actions.setMediaStartLooped(false));
  expect(loop.result.current).toBe(false);
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
  expect(saved.state).toMatchObject({ mediaStartLooped: false });
  act(() => actions.reset());
  expect(loop.result.current).toBe(true);
});

test("clamps preview quality to the same bounds exposed by the slider", async () => {
  const store = await import("./file-viewer-settings-store");
  const actions = renderHook(store.useFileViewerSettingsActions).result.current;
  const quality = renderHook(store.useInitialPreviewQuality);
  act(() => actions.setInitialPreviewQuality(10));
  expect(quality.result.current).toBe(40);
  act(() => actions.setInitialPreviewQuality(120));
  expect(quality.result.current).toBe(100);
});
