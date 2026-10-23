// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useImageSwipe } from "./use-image-swipe";
import type { ImageSwipeNavigation } from "./use-image-swipe";
import type * as MotionModule from "motion/react";
import {
  SWIPE_CARD_DRAG_ELASTIC,
  SWIPE_CARD_MAX_ROTATION,
} from "@/lib/swipe-card-constants";
import { useReviewSettingsActions } from "@/stores/review-settings-store";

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

let settings: ReturnType<typeof useReviewSettingsActions>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  reducedMotion.mockReturnValue(false);
  settings = renderHook(useReviewSettingsActions).result.current;
  act(() => settings.resetControlsSettings());
});

afterEach(() => {
  cleanup();
  act(() => settings.resetControlsSettings());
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
  { endX: 130, target: 13, offset: -120 },
  { endX: 370, target: 11, offset: 120 },
])(
  "tracks the finger and settles toward file $target only after release",
  async ({ endX, target, offset }) => {
    const { viewport, navigate, result, rerender } = setup();
    start(viewport);
    move(viewport, endX);
    expect(result.current.x.get()).toBe(offset * SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.session?.target?.fileId).toBe(target);
    expect(result.current.underScale.get()).toBe(0.95);
    expect(result.current.underY.get()).toBe(8);
    expect(navigate).not.toHaveBeenCalled();
    end(viewport, endX);
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(target);
    expect(Math.abs(result.current.x.get())).toBeGreaterThan(400);
    expect(Math.sign(result.current.x.get())).toBe(Math.sign(offset));
    expect(result.current.underScale.get()).toBe(1);
    expect(result.current.underY.get()).toBe(0);
    const settled = result.current.x.get();

    rerender({ fileId: target, loaded: false, enabled: true });
    expect(result.current.session?.pendingId).toBe(target);
    expect(result.current.x.get()).toBe(settled);
    rerender({ fileId: target, loaded: true, enabled: true });
    expect(result.current.session).toBeNull();
    expect(result.current.x.get()).toBe(0);
    expect(result.current.tintOpacity.get()).toBe(0);
    expect(result.current.skipFadeIn).toBe(true);
  },
);

test.each([
  { direction: "left", distance: 44, commits: false, target: 13 },
  { direction: "left", distance: 45, commits: true, target: 13 },
  { direction: "right", distance: 155, commits: false, target: 11 },
  { direction: "right", distance: 156, commits: true, target: 11 },
] as const)(
  "uses the saved $direction sensitivity at $distance pixels",
  async ({ direction, distance, commits, target }) => {
    act(() => {
      settings.setThreshold("left", 10);
      settings.setThreshold("right", 35);
    });
    const { viewport, navigate } = setup();
    const endX = 250 + (direction === "left" ? -distance : distance);
    start(viewport);
    move(viewport, endX);
    end(viewport, endX);
    await act(() => vi.advanceTimersByTimeAsync(250));
    if (commits) expect(navigate).toHaveBeenCalledExactlyOnceWith(target);
    else expect(navigate).not.toHaveBeenCalled();
  },
);

test("picks up sensitivity changes without interrupting the current drag", async () => {
  const { viewport, navigate, result } = setup();
  start(viewport);
  move(viewport, 180);
  act(() => settings.setThreshold("left", 10));
  expect(result.current.x.get()).toBe(-70 * SWIPE_CARD_DRAG_ELASTIC);
  end(viewport, 180);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
});

test("uses the final direction's sensitivity after reversing the drag", async () => {
  act(() => {
    settings.setThreshold("left", 5);
    settings.setThreshold("right", 35);
    settings.setThreshold("up", 5);
    settings.setThreshold("down", 5);
  });
  const { viewport, navigate } = setup();
  start(viewport);
  move(viewport, 150);
  move(viewport, 390, 200);
  end(viewport, 390);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
});

test.each([
  { offset: -20, opacity: 0 },
  { offset: 20, opacity: 0 },
  { offset: -44, opacity: 0 },
  { offset: 155, opacity: 0 },
  { offset: -45, opacity: 1 },
  { offset: 160, opacity: 1 },
])(
  "shows the slight tint only past the saved threshold at offset $offset",
  ({ offset, opacity }) => {
    act(() => {
      settings.setThreshold("left", 10);
      settings.setThreshold("right", 35);
    });
    const { viewport, result } = setup();
    start(viewport);
    move(viewport, 250 + offset);
    expect(result.current.tintOpacity.get()).toBeCloseTo(opacity);
  },
);

test("removes the tint when dragging back below the threshold or reversing direction", () => {
  act(() => {
    settings.setThreshold("left", 10);
    settings.setThreshold("right", 35);
  });
  const { viewport, result } = setup();
  start(viewport);
  move(viewport, 205);
  expect(result.current.tintOpacity.get()).toBe(1);
  move(viewport, 230);
  expect(result.current.tintOpacity.get()).toBe(0);
  move(viewport, 410);
  expect(result.current.tintOpacity.get()).toBe(1);
  move(viewport, 350);
  expect(result.current.tintOpacity.get()).toBe(0);
});

test("does not show a navigation tint when there is no adjacent file", () => {
  const { viewport, result } = setup({ next: false });
  start(viewport);
  move(viewport, -1000);
  expect(result.current.tintOpacity.get()).toBe(0);
});

test("shows the tint at the exact threshold used to commit navigation", async () => {
  act(() => settings.setThreshold("left", 22.5));
  const { viewport, result, navigate } = setup();
  start(viewport);
  move(viewport, 150);
  expect(result.current.tintOpacity.get()).toBe(1);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
});

test.each(["touch", "mouse"])(
  "preserves a second %s drag started while the previous card is exiting",
  async (input) => {
    const viewport = document.createElement("div");
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 300),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { result, rerender } = renderHook(
      ({ fileId, loaded }) =>
        useImageSwipe({
          viewport,
          fileId,
          loaded,
          enabled: true,
          navigation: {
            previous: { fileId: fileId - 1 },
            next: { fileId: fileId + 1 },
            navigate,
          },
        }),
      { initialProps: { fileId: 12, loaded: true } },
    );
    const beginDrag = () =>
      input === "touch"
        ? start(viewport)
        : fireEvent.mouseDown(viewport, {
            clientX: 250,
            clientY: 100,
            button: 0,
            buttons: 1,
          });
    const moveDrag = () =>
      input === "touch"
        ? move(viewport, 130)
        : fireEvent.mouseMove(window, {
            clientX: 130,
            clientY: 100,
            buttons: 1,
          });
    const endDrag = () =>
      input === "touch"
        ? end(viewport, 130)
        : fireEvent.mouseUp(window, { clientX: 130, clientY: 100, button: 0 });
    beginDrag();
    moveDrag();
    endDrag();
    beginDrag();
    moveDrag();
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
    rerender({ fileId: 13, loaded: true });
    expect(result.current.x.get()).toBe(-120 * SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.session?.target?.fileId).toBe(14);
    endDrag();
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual([13, 14]);
    rerender({ fileId: 14, loaded: true });
    beginDrag();
    moveDrag();
    endDrag();
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual([13, 14, 15]);
  },
);

test.each(["complete", "multitouch", "blur"])(
  "handles a buffered flick during exit: %s",
  async (outcome) => {
    const viewport = document.createElement("div");
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 300),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { rerender } = renderHook(
      ({ fileId, loaded }) =>
        useImageSwipe({
          viewport,
          fileId,
          loaded,
          enabled: true,
          navigation: {
            previous: { fileId: fileId - 1 },
            next: { fileId: fileId + 1 },
            navigate,
          },
        }),
      { initialProps: { fileId: 12, loaded: true } },
    );
    start(viewport);
    move(viewport, 130);
    end(viewport, 130);
    start(viewport);
    move(viewport, 130);
    end(viewport, 130);
    if (outcome === "multitouch")
      fireEvent.touchStart(viewport, {
        touches: [point(150), point(350, 100, 2)],
      });
    if (outcome === "blur") fireEvent.blur(window);
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
    rerender({ fileId: 13, loaded: false });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
    rerender({ fileId: 13, loaded: true });
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual(
      outcome === "complete" ? [13, 14] : [13],
    );
  },
);

test("keeps a repeat drag through a viewport change during the hand-off", async () => {
  const first = document.createElement("div");
  const second = document.createElement("div");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const { result, rerender } = renderHook(
    ({ viewport, fileId, loaded }) =>
      useImageSwipe({
        viewport,
        fileId,
        loaded,
        enabled: true,
        navigation: {
          previous: { fileId: fileId - 1 },
          next: { fileId: fileId + 1 },
          navigate,
        },
      }),
    { initialProps: { viewport: first, fileId: 12, loaded: true } },
  );
  start(first);
  move(first, 130);
  end(first, 130);
  start(first);
  move(first, 130);
  await act(() => vi.advanceTimersByTimeAsync(220));
  rerender({ viewport: second, fileId: 13, loaded: true });
  expect(result.current.session?.target?.fileId).toBe(14);
  end(second, 130);
  await act(() => vi.advanceTimersByTimeAsync(220));
  expect(navigate.mock.calls.map(([id]) => id)).toEqual([13, 14]);
});

test("snaps a short slow drag back without navigating", async () => {
  const { viewport, navigate, result } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(300));
  move(viewport, 220);
  end(viewport, 220);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.x.get()).toBe(0);
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test("uses the review-card distance threshold instead of a short flick shortcut", async () => {
  const { viewport, navigate } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(40));
  move(viewport, 205);
  end(viewport, 205);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
});

test("resists a boundary and reports it without navigating", async () => {
  const { viewport, navigate, result } = setup({ next: false });
  start(viewport);
  move(viewport, 150);
  expect(result.current.x.get()).toBeCloseTo(-20 * SWIPE_CARD_DRAG_ELASTIC);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(250));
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
    expect(result.current.x.get()).toBe(offset * SWIPE_CARD_DRAG_ELASTIC);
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
  await act(() => vi.advanceTimersByTimeAsync(250));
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

test.each([
  { endX: 130, endY: 160, rotation: (-108 / 200) * SWIPE_CARD_MAX_ROTATION },
  { endX: -1000, endY: 200, rotation: -SWIPE_CARD_MAX_ROTATION },
])(
  "follows diagonal movement with review elasticity and tilt $rotation",
  ({ endX, endY, rotation }) => {
    const { viewport, result } = setup();
    start(viewport);
    move(viewport, endX, endY);
    expect(result.current.x.get()).toBe((endX - 250) * SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.y.get()).toBe((endY - 100) * SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.rotate.get()).toBeCloseTo(rotation);
    expect(result.current.underScale.get()).toBe(0.95);
    expect(result.current.underY.get()).toBe(8);
  },
);

test("switches the one under-card when the drag reverses direction", () => {
  const { viewport, result } = setup();
  start(viewport);
  move(viewport, 130, 120);
  expect(result.current.session?.target?.fileId).toBe(13);
  expect(result.current.session?.direction).toBe("next");
  move(viewport, 370, 140);
  expect(result.current.session?.target?.fileId).toBe(11);
  expect(result.current.session?.direction).toBe("previous");
  expect(result.current.underScale.get()).toBe(0.95);
  expect(result.current.underY.get()).toBe(8);
});

test("vertical movement after horizontal intent cannot trigger navigation", async () => {
  const { viewport, result, navigate } = setup();
  start(viewport);
  move(viewport, 230);
  move(viewport, 220, 400);
  expect(result.current.y.get()).toBe(300 * SWIPE_CARD_DRAG_ELASTIC);
  end(viewport, 220);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
  expect(result.current.x.get()).toBe(0);
  expect(result.current.y.get()).toBe(0);
  expect(result.current.rotate.get()).toBe(0);
});

test.each([
  { distance: 88, commits: false },
  { distance: 90, commits: true },
])(
  "checks the visual horizontal threshold at $distance pixels",
  async ({ distance, commits }) => {
    const { viewport, navigate } = setup();
    start(viewport);
    move(viewport, 250 - distance);
    end(viewport, 250 - distance);
    await act(() => vi.advanceTimersByTimeAsync(250));
    expect(navigate).toHaveBeenCalledTimes(commits ? 1 : 0);
  },
);
