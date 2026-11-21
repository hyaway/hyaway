// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { usePrefetchFileImage } from "@/hooks/use-url-with-api-key";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import {
  KEYBOARD_NAVIGATION_INTERVAL_MS,
  useFileContextNavigation,
} from "./use-file-context-navigation";

const { navigate } = vi.hoisted(() => ({
  navigate: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  usePrefetchFileImage: vi.fn(),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: vi.fn(() => ({ data: undefined })),
}));

const frames = new Map<number, FrameRequestCallback>();
let frameId = 0;
beforeEach(() => {
  frames.clear();
  frameId = 0;
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      frames.set(++frameId, callback);
      return frameId;
    }),
  );
  vi.stubGlobal(
    "cancelAnimationFrame",
    vi.fn((id: number) => {
      frames.delete(id);
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderFrame() {
  act(() => {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(performance.now());
  });
}

function setup(fileId = 2) {
  return renderHook(
    ({ id }) =>
      useFileContextNavigation({
        fileId: id,
        fileIds: [1, 2, 3],
        isLoading: false,
        isError: false,
        contextRoute: "/history/$fileId",
        buildParams: (targetId) => ({ fileId: String(targetId) }),
      }),
    { initialProps: { id: fileId } },
  );
}

test("exposes adjacent targets and navigates in the same context", async () => {
  const { result } = setup();
  expect(result.current.imageNavigation.previous?.fileId).toBe(1);
  expect(result.current.imageNavigation.next?.fileId).toBe(3);
  await result.current.imageNavigation.navigate(3);
  expect(navigate).toHaveBeenCalledWith({
    to: "/history/$fileId",
    params: { fileId: "3" },
    replace: true,
  });
});

test("observes only adjacent metadata and defers image warming until metadata arrives", () => {
  const { rerender } = setup(1);
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(0);
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(2);
  expect(usePrefetchFileImage).toHaveBeenCalledWith(undefined);
  vi.mocked(useGetSingleFileMetadata).mockClear();
  rerender({ id: 2 });
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(1);
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(3);
  expect(useGetSingleFileMetadata).toHaveBeenCalledTimes(2);
});
test("exposes a null target at the beginning and end", () => {
  const first = setup(1);
  expect(first.result.current.imageNavigation.previous).toBeNull();
  first.unmount();
  const last = setup(3);
  expect(last.result.current.imageNavigation.next).toBeNull();
});

test("resolves neighbors of a newly displayed file before the route rerenders", () => {
  const { result } = setup(1);
  expect(result.current.imageNavigation.getAdjacent?.(2, "next")?.fileId).toBe(
    3,
  );
  expect(
    result.current.imageNavigation.getAdjacent?.(2, "previous")?.fileId,
  ).toBe(1);
  expect(result.current.imageNavigation.getAdjacent?.(3, "next")).toBeNull();
  expect(
    result.current.imageNavigation.getAdjacent?.(1, "previous"),
  ).toBeNull();
  expect(result.current.imageNavigation.getAdjacent?.(99, "next")).toBeNull();
});

test("keeps keyboard and button navigation unchanged", () => {
  const { result } = setup();
  fireEvent.keyDown(window, { key: "[" });
  renderFrame();
  result.current.navActions[1].onClick();
  expect(navigate.mock.calls.map(([options]) => options.params.fileId)).toEqual(
    ["1", "3"],
  );
});

test.each(["[", "]", "{", "}"])(
  "throttles held %s repeats to one navigation per configured interval",
  (key) => {
    let time = 0;
    vi.spyOn(performance, "now").mockImplementation(() => time);
    setup();
    const interval = KEYBOARD_NAVIGATION_INTERVAL_MS;
    for (const timestamp of [
      0,
      interval / 4,
      interval / 2,
      interval - 1,
      interval,
      interval + 1,
      2 * interval - 1,
      2 * interval,
    ]) {
      time = timestamp;
      fireEvent.keyDown(window, { key, repeat: timestamp !== 0 });
      renderFrame();
    }
    expect(navigate).toHaveBeenCalledTimes(3);
  },
);

test.each(["[", "]", "{", "}"])(
  "starts a discrete %s navigation without waiting for an animation frame",
  (key) => {
    setup();
    fireEvent.keyDown(window, { key });
    expect(navigate).toHaveBeenCalledOnce();
    expect(frames.size).toBe(0);
  },
);

test("does not drop rapid separate presses or direction changes", () => {
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);
  setup();
  const interval = KEYBOARD_NAVIGATION_INTERVAL_MS;
  for (const [timestamp, key] of [
    [0, "]"],
    [interval / 5, "["],
    [(interval * 2) / 5, "]"],
    [(interval * 4) / 5, "["],
    [interval, "["],
    [interval * 1.2, "]"],
    [interval * 2 - 1, "["],
    [interval * 2, "]"],
  ] as const) {
    time = timestamp;
    fireEvent.keyDown(window, { key });
    renderFrame();
  }
  expect(navigate.mock.calls.map(([options]) => options.params.fileId)).toEqual(
    ["3", "1", "3", "1", "1", "3", "1", "3"],
  );
});

test("retains the repeat throttle across navigation rerenders", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const { rerender } = setup();
  fireEvent.keyDown(window, { key: "]" });
  renderFrame();
  rerender({ id: 2 });
  fireEvent.keyDown(window, { key: "]", repeat: true });
  expect(navigate).toHaveBeenCalledTimes(1);
});

test("does not throttle footer buttons or leave a trailing navigation after release", () => {
  vi.spyOn(performance, "now").mockReturnValue(0);
  const setTimeoutSpy = vi.spyOn(window, "setTimeout");
  const { result } = setup();
  setTimeoutSpy.mockClear();
  fireEvent.keyDown(window, { key: "]" });
  renderFrame();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  fireEvent.keyUp(window, { key: "]" });
  result.current.navActions[1].onClick();
  result.current.navActions[1].onClick();
  expect(navigate).toHaveBeenCalledTimes(3);
  expect(setTimeoutSpy).not.toHaveBeenCalled();
  expect(frames.size).toBe(0);
});

test("coalesces held repeats within one animation frame into the latest direction", () => {
  setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  fireEvent.keyDown(window, { key: "[", repeat: true });
  expect(navigate).not.toHaveBeenCalled();
  expect(frames.size).toBe(1);
  renderFrame();
  expect(navigate).toHaveBeenCalledExactlyOnceWith({
    to: "/history/$fileId",
    params: { fileId: "1" },
    replace: true,
  });
  expect(frames.size).toBe(0);
});

test("a discrete press supersedes a queued repeat without waiting or navigating twice", () => {
  setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  fireEvent.keyDown(window, { key: "[" });
  expect(navigate).toHaveBeenCalledExactlyOnceWith({
    to: "/history/$fileId",
    params: { fileId: "1" },
    replace: true,
  });
  renderFrame();
  expect(navigate).toHaveBeenCalledOnce();
});

test.each([
  { key: "[", release: "[" },
  { key: "]", release: "]" },
  { key: "{", release: "[" },
  { key: "}", release: "]" },
  { key: "}", release: "]", code: "BracketRight" },
])("cancels a queued $key repeat on release", ({ key, release, code }) => {
  setup();
  fireEvent.keyDown(window, { key, code, repeat: true });
  fireEvent.keyUp(window, { key: release, code });
  expect(frames.size).toBe(0);
  renderFrame();
  expect(navigate).not.toHaveBeenCalled();
});

test("releasing another key does not discard the latest coalesced repeat", () => {
  setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  fireEvent.keyDown(window, { key: "[", repeat: true });
  fireEvent.keyUp(window, { key: "]" });
  fireEvent.keyUp(window, { key: "Shift" });
  expect(frames.size).toBe(1);
  renderFrame();
  expect(navigate).toHaveBeenCalledExactlyOnceWith({
    to: "/history/$fileId",
    params: { fileId: "1" },
    replace: true,
  });
});

test.each(["blur", "hidden"])("cancels a queued repeat on %s", (reason) => {
  setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  if (reason === "blur") {
    fireEvent.blur(window);
  } else {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    fireEvent(document, new Event("visibilitychange"));
  }
  expect(frames.size).toBe(0);
  renderFrame();
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["input", "overlay", "hidden"])(
  "drops a queued repeat if %s blocks navigation before its frame",
  (reason) => {
    setup();
    fireEvent.keyDown(window, { key: "]", repeat: true });
    const element = document.createElement(
      reason === "input" ? "input" : "div",
    );
    document.body.append(element);
    try {
      if (reason === "input") element.focus();
      if (reason === "overlay") {
        element.setAttribute("data-slot", "popover-content");
        element.setAttribute("data-open", "");
      }
      if (reason === "hidden")
        vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
      renderFrame();
      expect(navigate).not.toHaveBeenCalled();
    } finally {
      element.remove();
    }
  },
);

test("measures the throttle from the navigation frame, not the earlier key event", () => {
  let time = 0;
  vi.spyOn(performance, "now").mockImplementation(() => time);
  setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  time = 16;
  renderFrame();
  time = KEYBOARD_NAVIGATION_INTERVAL_MS;
  fireEvent.keyDown(window, { key: "[", repeat: true });
  expect(frames.size).toBe(0);
  time += 16;
  fireEvent.keyDown(window, { key: "[", repeat: true });
  renderFrame();
  expect(navigate).toHaveBeenCalledTimes(2);
});

test("cancels pending keyboard navigation on unmount", () => {
  const { unmount } = setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  unmount();
  renderFrame();
  expect(navigate).not.toHaveBeenCalled();
});

test("keeps a pending frame across a rerender of the same file", () => {
  const { rerender } = setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  rerender({ id: 2 });
  expect(frames.size).toBe(1);
  renderFrame();
  expect(navigate).toHaveBeenCalledTimes(1);
});

test("cancels a pending frame when another navigation changes the current file", () => {
  const { rerender } = setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  rerender({ id: 1 });
  renderFrame();
  expect(navigate).not.toHaveBeenCalled();
});

test("does not let a pending keyboard frame override a footer button", () => {
  const { result } = setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  result.current.navActions[0].onClick();
  renderFrame();
  expect(navigate.mock.calls.map(([options]) => options.params.fileId)).toEqual(
    ["1"],
  );
});

test("does not let a pending keyboard frame override swipe navigation", async () => {
  const { result } = setup();
  fireEvent.keyDown(window, { key: "]", repeat: true });
  await result.current.imageNavigation.navigate(1);
  renderFrame();
  expect(navigate.mock.calls.map(([options]) => options.params.fileId)).toEqual(
    ["1"],
  );
});
test("does not let the old global swipe handler navigate image-managed surfaces", () => {
  setup();
  const image = document.createElement("div");
  image.setAttribute("data-image-swipe", "");
  document.body.append(image);
  fireEvent.touchStart(image, {
    touches: [{ clientX: 250, clientY: 100, identifier: 1 }],
  });
  fireEvent.touchMove(image, {
    touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
  });
  fireEvent.touchEnd(image);
  image.remove();
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["video-controls", "media-time-slider", "file-metadata"])(
  "does not immediately navigate swipes outside cards on %s",
  (className) => {
    setup();
    const element = document.createElement("div");
    element.className = className;
    document.body.append(element);
    fireEvent.touchStart(element, {
      touches: [{ clientX: 250, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchMove(element, {
      touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchEnd(element);
    element.remove();
    expect(navigate).not.toHaveBeenCalled();
  },
);
