// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useVidstackViewerMode } from "./use-vidstack-viewer-mode";
import type { MediaPlayerInstance } from "@vidstack/react";
import type { ViewerMode } from "./use-viewer-mode";

let viewerMode: ViewerMode = "inline";
let fullscreen: Element | null = null;
const fullscreenRootRef = { current: document.createElement("div") };
const exitViewerMode = vi.fn<() => Promise<boolean>>();

vi.mock("./media-swipe-card", () => ({
  useMediaSwipe: () => ({
    viewerMode,
    fullscreenRootRef,
    exitViewerMode,
    enterFullscreen: vi.fn(),
    toggleTheater: vi.fn(),
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  viewerMode = "inline";
  fullscreen = null;
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => fullscreen,
  });
  exitViewerMode.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "fullscreenElement");
});

test("synchronizes inherited fullscreen with the newest player and stops on unmount", () => {
  fullscreen = fullscreenRootRef.current;
  const first = { dispatch: vi.fn<MediaPlayerInstance["dispatch"]>() };
  const next = { dispatch: vi.fn<MediaPlayerInstance["dispatch"]>() };
  const { result, unmount } = renderHook(useVidstackViewerMode);
  const detachFirst = result.current.setPlayer(first);
  expect(first.dispatch).toHaveBeenLastCalledWith("fullscreen-change", {
    detail: true,
  });
  result.current.setPlayer(next);
  detachFirst?.();
  fullscreen = null;
  fireEvent(document, new Event("fullscreenchange"));
  expect(next.dispatch).toHaveBeenLastCalledWith("fullscreen-change", {
    detail: false,
  });
  expect(first.dispatch).toHaveBeenCalledOnce();
  unmount();
  fireEvent(document, new Event("fullscreenchange"));
  expect(next.dispatch).toHaveBeenCalledTimes(2);
});

test.each(["inline", "theater", "fullscreen"] as const)(
  "handles Escape appropriately in %s mode",
  (mode) => {
    viewerMode = mode;
    renderHook(useVidstackViewerMode);
    fireEvent.keyDown(window, { key: "Escape" });
    if (mode === "theater") {
      expect(exitViewerMode).toHaveBeenCalledOnce();
    } else {
      expect(exitViewerMode).not.toHaveBeenCalled();
    }
  },
);
