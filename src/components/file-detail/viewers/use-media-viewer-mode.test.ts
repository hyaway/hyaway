// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useMediaViewerMode } from "./use-media-viewer-mode";
import type { ViewerMode } from "./use-viewer-mode";

let viewerMode: ViewerMode = "inline";
const exitViewerMode = vi.fn();
vi.mock("./media-swipe-card", () => ({
  useMediaSwipe: () => ({
    viewerMode,
    exitViewerMode,
    toggleFullscreen: vi.fn(),
    toggleTheater: vi.fn(),
  }),
}));
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

test("leaves fullscreen to the native player when container fullscreen is unavailable", () => {
  const { result } = renderHook(useMediaViewerMode);
  expect(result.current.canFullscreenBoundary).toBe(false);
});

test.each(["inline", "theater", "fullscreen"] as const)(
  "handles Escape appropriately in %s mode",
  (mode) => {
    viewerMode = mode;
    renderHook(useMediaViewerMode);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(exitViewerMode).toHaveBeenCalledTimes(mode === "theater" ? 1 : 0);
  },
);
test("does not exit theater when Escape belongs to an open app menu", () => {
  viewerMode = "theater";
  const menu = document.createElement("div");
  menu.setAttribute("data-slot", "dropdown-menu-content");
  menu.setAttribute("data-open", "");
  document.body.append(menu);
  renderHook(useMediaViewerMode);
  fireEvent.keyDown(menu, { key: "Escape" });
  expect(exitViewerMode).not.toHaveBeenCalled();
  menu.remove();
});
