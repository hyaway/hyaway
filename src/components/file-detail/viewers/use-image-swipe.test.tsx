// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useImageSwipe } from "./use-image-swipe";
import type { ImageSwipeNavigation } from "./use-image-swipe";
import type * as MotionModule from "motion/react";

const { notify, notifyError, reducedMotion } = vi.hoisted(() => ({
  notify: vi.fn(),
  notifyError: vi.fn(),
  reducedMotion: vi.fn(() => false),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(notify, { error: notifyError }),
}));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof MotionModule>()),
  useReducedMotion: reducedMotion,
  animate: (
    value: MotionModule.MotionValue<number>,
    target: number,
    options: { duration: number; onComplete?: () => void },
  ) => {
    const timer = setTimeout(() => {
      value.set(target);
      options.onComplete?.();
    }, options.duration * 1000);
    return { stop: () => clearTimeout(timer) };
  },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  reducedMotion.mockReturnValue(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup({ enabled = true, next = true } = {}) {
  const viewport = document.createElement("div");
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const navigation: ImageSwipeNavigation = {
    previous: { fileId: 11 },
    next: next ? { fileId: 13 } : null,
    navigate,
  };
  const hook = renderHook(
    ({ fileId, loaded, enabled: canSwipe }) =>
      useImageSwipe({
        viewport,
        fileId,
        loaded,
        enabled: canSwipe,
        navigation,
      }),
    { initialProps: { fileId: 12, loaded: true, enabled } },
  );
  return { ...hook, viewport, navigate };
}

function point(x: number, y = 100, identifier = 1) {
  return { clientX: x, clientY: y, identifier };
}

function start(viewport: HTMLElement, x = 250) {
  fireEvent.touchStart(viewport, { touches: [point(x)] });
}

function move(viewport: HTMLElement, x: number, y = 100) {
  fireEvent.touchMove(viewport, { touches: [point(x, y)] });
}

function end(viewport: HTMLElement, x: number) {
  fireEvent.touchEnd(viewport, { touches: [], changedTouches: [point(x)] });
}

test.each([
  { endX: 130, target: 13, offset: -120, settled: -400 },
  { endX: 370, target: 11, offset: 120, settled: 400 },
])(
  "tracks the finger and settles toward file $target only after release",
  async ({ endX, target, offset, settled }) => {
    const { viewport, navigate, result, rerender } = setup();
    start(viewport);
    move(viewport, endX);
    expect(result.current.x.get()).toBe(offset);
    expect(result.current.nextX.get() - result.current.x.get()).toBe(400);
    expect(result.current.previousX.get() - result.current.x.get()).toBe(-400);
    expect(navigate).not.toHaveBeenCalled();
    end(viewport, endX);
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(target);
    expect(result.current.x.get()).toBe(settled);

    rerender({ fileId: target, loaded: false, enabled: true });
    expect(result.current.session?.pendingId).toBe(target);
    expect(result.current.x.get()).toBe(settled);
    rerender({ fileId: target, loaded: true, enabled: true });
    expect(result.current.session).toBeNull();
    expect(result.current.x.get()).toBe(0);
    expect(result.current.skipFadeIn).toBe(true);
  },
);

test("snaps a short slow drag back without navigating", async () => {
  const { viewport, navigate, result } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(300));
  move(viewport, 220);
  end(viewport, 220);
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(result.current.x.get()).toBe(0);
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test("accepts a short fast flick", async () => {
  const { viewport, navigate } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(40));
  move(viewport, 205);
  end(viewport, 205);
  await act(() => vi.advanceTimersByTimeAsync(220));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
});

test("resists a boundary and reports it without navigating", async () => {
  const { viewport, navigate, result } = setup({ next: false });
  start(viewport);
  move(viewport, 150);
  expect(result.current.x.get()).toBe(-20);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(notify).toHaveBeenCalledWith("No next file", { duration: 1500 });
  expect(result.current.x.get()).toBe(0);
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["touchcancel", "multitouch", "resize"])(
  "cancels on %s",
  async (reason) => {
    const { viewport, navigate, result } = setup();
    start(viewport);
    move(viewport, 150);
    if (reason === "touchcancel") fireEvent.touchCancel(viewport);
    if (reason === "multitouch")
      fireEvent.touchStart(viewport, {
        touches: [point(150), point(350, 100, 2)],
      });
    if (reason === "resize") fireEvent.resize(window);
    end(viewport, 150);
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(result.current.x.get()).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
  },
);

test("leaves vertical scrolling and zoomed image panning alone", async () => {
  const { viewport, navigate, result, rerender } = setup();
  start(viewport);
  move(viewport, 240, 200);
  end(viewport, 240);
  expect(result.current.session).toBeNull();
  rerender({ fileId: 12, loaded: true, enabled: false });
  start(viewport);
  move(viewport, 100);
  end(viewport, 100);
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(result.current.x.get()).toBe(0);
  expect(navigate).not.toHaveBeenCalled();
});

test("ignores touch and mouse drags starting on controls", () => {
  const { viewport, result, navigate } = setup();
  const button = document.createElement("button");
  viewport.append(button);
  fireEvent.touchStart(button, { touches: [point(250)] });
  move(viewport, 100);
  end(viewport, 100);
  fireEvent.mouseDown(button, { clientX: 250, button: 0, buttons: 1 });
  fireEvent.mouseMove(window, { clientX: 100, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 100, button: 0 });
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test("a different navigation cancels an in-flight slide", async () => {
  const { viewport, navigate, result, rerender } = setup();
  start(viewport);
  move(viewport, 150);
  end(viewport, 150);
  rerender({ fileId: 99, loaded: false, enabled: true });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).not.toHaveBeenCalled();
  expect(result.current.session).toBeNull();
  expect(result.current.x.get()).toBe(0);
});

test("surfaces failed navigation and restores the current image", async () => {
  const { viewport, navigate, result } = setup();
  navigate.mockRejectedValueOnce(new Error("Navigation failed"));
  start(viewport);
  move(viewport, 150);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(220));
  expect(notifyError).toHaveBeenCalledWith("Could not open file", {
    description: "Navigation failed",
  });
  expect(result.current.session).toBeNull();
  expect(result.current.x.get()).toBe(0);
  expect(result.current.skipFadeIn).toBe(false);
});

test("respects reduced motion for settling", async () => {
  reducedMotion.mockReturnValue(true);
  const { viewport, navigate } = setup();
  start(viewport);
  move(viewport, 150);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
});

test("ignores additional swipes while a navigation is settling or loading", async () => {
  const { viewport, navigate, result } = setup();
  start(viewport);
  move(viewport, 150);
  end(viewport, 150);
  start(viewport);
  move(viewport, 370);
  end(viewport, 370);
  await act(() => vi.advanceTimersByTimeAsync(220));
  start(viewport);
  move(viewport, 370);
  end(viewport, 370);
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
  expect(result.current.session?.pendingId).toBe(13);
});

test("cancels an unfinished slide on unmount", async () => {
  const { viewport, navigate, unmount } = setup();
  start(viewport);
  move(viewport, 150);
  end(viewport, 150);
  unmount();
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).not.toHaveBeenCalled();
});

test.each([
  { endX: 130, target: 13, offset: -120 },
  { endX: 370, target: 11, offset: 120 },
])(
  "tracks a left-mouse drag toward file $target and commits on release outside the viewport",
  async ({ endX, target, offset }) => {
    const { viewport, navigate, result } = setup();
    fireEvent.mouseDown(viewport, {
      clientX: 250,
      clientY: 100,
      button: 0,
      buttons: 1,
    });
    expect(fireEvent.dragStart(viewport)).toBe(false);
    fireEvent.mouseMove(window, { clientX: endX, clientY: 100, buttons: 1 });
    expect(result.current.x.get()).toBe(offset);
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.mouseUp(window, { clientX: endX, clientY: 100, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(target);
  },
);

test("snaps a short mouse drag back without navigating", async () => {
  const { viewport, navigate, result } = setup();
  fireEvent.mouseDown(viewport, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  await act(() => vi.advanceTimersByTimeAsync(300));
  fireEvent.mouseMove(window, { clientX: 225, clientY: 100, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 225, clientY: 100, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(result.current.x.get()).toBe(0);
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test.each([1, 2])("does not navigate with mouse button %s", async (button) => {
  const { viewport, navigate, result } = setup();
  fireEvent.mouseDown(viewport, { clientX: 250, clientY: 100, button });
  fireEvent.mouseMove(window, {
    clientX: 100,
    clientY: 100,
    buttons: button === 1 ? 4 : 2,
  });
  fireEvent.mouseUp(window, { clientX: 100, clientY: 100, button });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["blur", "released-button", "contextmenu"])(
  "cancels a mouse drag on %s",
  async (reason) => {
    const { viewport, navigate, result } = setup();
    fireEvent.mouseDown(viewport, {
      clientX: 250,
      clientY: 100,
      button: 0,
      buttons: 1,
    });
    fireEvent.mouseMove(window, { clientX: 100, clientY: 100, buttons: 1 });
    if (reason === "blur") fireEvent.blur(window);
    if (reason === "released-button")
      fireEvent.mouseMove(window, { clientX: 100, clientY: 100, buttons: 0 });
    if (reason === "contextmenu") fireEvent.contextMenu(viewport);
    fireEvent.mouseUp(window, { clientX: 100, clientY: 100, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(result.current.x.get()).toBe(0);
    expect(result.current.session).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
  },
);

test("leaves normal mouse clicks and zoomed mouse panning alone", async () => {
  const { viewport, navigate, result, rerender } = setup();
  fireEvent.mouseDown(viewport, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseUp(window, { clientX: 250, clientY: 100, button: 0 });
  expect(result.current.session).toBeNull();
  rerender({ fileId: 12, loaded: true, enabled: false });
  expect(
    fireEvent.mouseDown(viewport, {
      clientX: 250,
      clientY: 100,
      button: 0,
      buttons: 1,
    }),
  ).toBe(true);
  fireEvent.mouseMove(window, { clientX: 100, clientY: 100, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 100, clientY: 100, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(result.current.x.get()).toBe(0);
  expect(navigate).not.toHaveBeenCalled();
});
