// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useViewerMode } from "./use-viewer-mode";

const { error } = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error } }));

let fullscreen: Element | null = null;
let host: HTMLDivElement;
const requestFullscreen = vi.fn<() => Promise<void>>();
const exitFullscreen = vi.fn<() => Promise<void>>();

beforeEach(() => {
  vi.clearAllMocks();
  fullscreen = null;
  host = document.createElement("div");
  document.body.append(host);
  Object.defineProperty(host, "requestFullscreen", {
    configurable: true,
    value: requestFullscreen,
  });
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => fullscreen,
  });
  Object.defineProperty(document, "exitFullscreen", {
    configurable: true,
    value: exitFullscreen,
  });
  requestFullscreen.mockImplementation(() => {
    fullscreen = host;
    fireEvent(document, new Event("fullscreenchange"));
    return Promise.resolve();
  });
  exitFullscreen.mockImplementation(() => {
    fullscreen = null;
    fireEvent(document, new Event("fullscreenchange"));
    return Promise.resolve();
  });
});
afterEach(() => {
  cleanup();
  host.remove();
  Reflect.deleteProperty(document, "fullscreenElement");
  Reflect.deleteProperty(document, "exitFullscreen");
});

function controller() {
  const hook = renderHook(useViewerMode);
  hook.result.current.fullscreenRootRef.current = host;
  return hook;
}

test("uses one native fullscreen host and does not request it again when already active", async () => {
  const { result } = controller();
  await act(() => result.current.enterFullscreen());
  expect(result.current.viewerMode).toBe("fullscreen");
  expect(document.fullscreenElement).toBe(host);
  await act(() => result.current.enterFullscreen());
  expect(requestFullscreen).toHaveBeenCalledOnce();
  await act(() => result.current.toggleFullscreen());
  expect(result.current.viewerMode).toBe("inline");
  expect(document.fullscreenElement).toBeNull();
});

test("keeps the intended theater mode when fullscreenchange precedes exit completion", async () => {
  const { result } = controller();
  await act(() => result.current.enterFullscreen());
  let finishExit = () => {};
  exitFullscreen.mockImplementation(() => {
    fullscreen = null;
    fireEvent(document, new Event("fullscreenchange"));
    return new Promise<void>((resolve) => {
      finishExit = resolve;
    });
  });
  let transition: Promise<boolean>;
  act(() => {
    transition = result.current.toggleTheater();
  });
  expect(result.current.viewerMode).toBe("theater");
  await act(async () => {
    finishExit();
    expect(await transition).toBe(true);
  });
  expect(result.current.viewerMode).toBe("theater");
});

test("keeps theater after the exit promise resolves before fullscreenchange", async () => {
  const { result } = controller();
  await act(() => result.current.enterFullscreen());
  exitFullscreen.mockImplementation(() => {
    fullscreen = null;
    return Promise.resolve();
  });
  await act(() => result.current.toggleTheater());
  fireEvent(document, new Event("fullscreenchange"));
  expect(result.current.viewerMode).toBe("theater");
});

test("returns inline on native fullscreen exit without resetting theater for unrelated events", async () => {
  const { result } = controller();
  await act(() => result.current.enterFullscreen());
  fullscreen = null;
  fireEvent(document, new Event("fullscreenchange"));
  expect(result.current.viewerMode).toBe("inline");
  await act(() => result.current.toggleTheater());
  fullscreen = document.createElement("div");
  fireEvent(document, new Event("fullscreenchange"));
  expect(result.current.viewerMode).toBe("theater");
  await act(() => result.current.exitViewerMode());
  expect(exitFullscreen).not.toHaveBeenCalled();
});

test("reports unsupported fullscreen without changing mode", async () => {
  const { result } = controller();
  Reflect.deleteProperty(host, "requestFullscreen");
  await act(async () => {
    expect(await result.current.enterFullscreen()).toBe(false);
  });
  expect(error).toHaveBeenCalledWith("Fullscreen is not supported");
  expect(result.current.viewerMode).toBe("inline");
});

test("preserves theater and reports a denied fullscreen entry", async () => {
  const { result } = controller();
  await act(() => result.current.toggleTheater());
  requestFullscreen.mockRejectedValue(new Error("Entry denied"));
  await act(async () => {
    expect(await result.current.enterFullscreen()).toBe(false);
  });
  expect(error).toHaveBeenCalledWith("Could not enter fullscreen", {
    description: "Entry denied",
  });
  expect(result.current.viewerMode).toBe("theater");
});

test.each(["exitViewerMode", "toggleTheater"] as const)(
  "preserves fullscreen and reports a denied %s transition",
  async (command) => {
    const { result } = controller();
    await act(() => result.current.enterFullscreen());
    exitFullscreen.mockRejectedValue(new Error("Exit denied"));
    await act(async () => {
      expect(await result.current[command]()).toBe(false);
    });
    expect(error).toHaveBeenCalledWith("Could not exit fullscreen", {
      description: "Exit denied",
    });
    expect(result.current.viewerMode).toBe("fullscreen");
    expect(document.fullscreenElement).toBe(host);
  },
);
