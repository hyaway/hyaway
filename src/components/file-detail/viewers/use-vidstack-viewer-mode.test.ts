// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useVidstackViewerMode } from "./use-vidstack-viewer-mode";
import type { Dispatch, SetStateAction } from "react";
import type { MediaPlayerInstance } from "@vidstack/react";
import type { ViewerMode } from "./media-swipe-card";

const { error } = vi.hoisted(() => ({ error: vi.fn() }));
let viewerMode: ViewerMode = "inline";
let fullscreen: Element | null = null;
const fullscreenRootRef = { current: document.createElement("div") };
const setViewerMode = vi.fn<Dispatch<SetStateAction<ViewerMode>>>();
const exitFullscreen = vi.fn<() => Promise<void>>();

vi.mock("./media-swipe-card", () => ({
  useMediaSwipe: () => ({ viewerMode, setViewerMode, fullscreenRootRef }),
}));
vi.mock("sonner", () => ({ toast: { error } }));

beforeEach(() => {
  vi.clearAllMocks();
  viewerMode = "inline";
  fullscreen = null;
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => fullscreen,
  });
  Object.defineProperty(document, "exitFullscreen", {
    configurable: true,
    value: exitFullscreen,
  });
  exitFullscreen.mockResolvedValue();
});
afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, "fullscreenElement");
  Reflect.deleteProperty(document, "exitFullscreen");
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

test("exits the shared native fullscreen host before entering theater", async () => {
  fullscreen = fullscreenRootRef.current;
  viewerMode = "fullscreen";
  let finishExit = () => {};
  exitFullscreen.mockImplementation(
    () =>
      new Promise<void>((resolve) => {
        finishExit = resolve;
      }),
  );
  const { result } = renderHook(useVidstackViewerMode);
  act(() => result.current.toggleTheater());
  expect(exitFullscreen).toHaveBeenCalledOnce();
  expect(setViewerMode).not.toHaveBeenCalled();
  await act(() => Promise.resolve(finishExit()));
  expect(setViewerMode).toHaveBeenCalledWith("theater");
});

test("reports a denied fullscreen exit without changing modes", async () => {
  fullscreen = fullscreenRootRef.current;
  viewerMode = "fullscreen";
  exitFullscreen.mockRejectedValue(new Error("Exit denied"));
  const { result } = renderHook(useVidstackViewerMode);
  await act(() => {
    result.current.toggleTheater();
    return Promise.resolve();
  });
  expect(error).toHaveBeenCalledWith("Could not exit fullscreen", {
    description: "Exit denied",
  });
  expect(setViewerMode).not.toHaveBeenCalled();
});

test.each(["inline", "theater", "fullscreen"] as const)(
  "handles Escape appropriately in %s mode",
  (mode) => {
    viewerMode = mode;
    renderHook(useVidstackViewerMode);
    fireEvent.keyDown(window, { key: "Escape" });
    if (mode === "theater") {
      expect(setViewerMode).toHaveBeenCalledWith("inline");
    } else {
      expect(setViewerMode).not.toHaveBeenCalled();
    }
  },
);
