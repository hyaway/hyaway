// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  MEDIA_SWIPE_BOUNDARY_MAX_PULL,
  MEDIA_SWIPE_INTENT_START,
  MEDIA_SWIPE_MAX_ROTATION,
  MEDIA_SWIPE_PIVOT_HEIGHT,
  SWIPE_CARD_DRAG_ELASTIC,
  SWIPE_CARD_STACK_SCALE_STEP,
} from "@/lib/swipe-card-constants";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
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

function setup({ enabled = true, previous = true, next = true } = {}) {
  const viewport = document.createElement("div");
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const navigation: ImageSwipeNavigation = {
    previous: previous ? { fileId: 11 } : null,
    next: next ? { fileId: 13 } : null,
    getAdjacent: (id, direction) =>
      (direction === "next" && !next && id >= 12) ||
      (direction === "previous" && !previous && id <= 12)
        ? null
        : { fileId: id + (direction === "previous" ? -1 : 1) },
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

test.each(["mouse", "touch"])(
  "selects on release and lets the next %s drag move immediately without a route or image-load acknowledgement",
  async (input) => {
    const viewport = document.createElement("div");
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, 400, 300),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useImageSwipe({
        viewport,
        fileId: 12,
        loaded: true,
        enabled: true,
        navigation: {
          previous: { fileId: 11 },
          next: { fileId: 13 },
          getAdjacent: (id: number, direction: "previous" | "next") => ({
            fileId: id + (direction === "previous" ? -1 : 1),
          }),
          navigate,
        },
      }),
    );
    const down = () =>
      input === "touch"
        ? start(viewport)
        : fireEvent.mouseDown(viewport, {
            clientX: 250,
            clientY: 100,
            button: 0,
            buttons: 1,
          });
    const drag = (endX: number) =>
      input === "touch"
        ? move(viewport, endX)
        : fireEvent.mouseMove(window, {
            clientX: endX,
            clientY: 100,
            buttons: 1,
          });
    const up = (endX: number) =>
      input === "touch"
        ? end(viewport, endX)
        : fireEvent.mouseUp(window, {
            clientX: endX,
            clientY: 100,
            button: 0,
          });
    down();
    drag(130);
    up(130);
    expect(result.current.activeTarget?.fileId).toBe(13);
    expect(result.current.x.get()).toBe(0);
    down();
    drag(130);
    expect(result.current.x.get()).toBe(-108);
    expect(result.current.session?.sourceId).toBe(13);
    expect(result.current.session?.target?.fileId).toBe(14);
    up(130);
    expect(result.current.activeTarget?.fileId).toBe(14);
    expect(result.current.exits.map((exit) => exit.fileId)).toEqual([12, 13]);
    expect(result.current.exits[0].pose.x.get()).toBe(-108);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual([14]);
    down();
    drag(370);
    expect(result.current.session?.sourceId).toBe(14);
    expect(result.current.session?.target?.fileId).toBe(13);
    up(370);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual([14, 13]);
  },
);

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
    const exitDistance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    expect(result.current.previewScale.get()).toBeCloseTo(
      1 -
        SWIPE_CARD_STACK_SCALE_STEP +
        SWIPE_CARD_STACK_SCALE_STEP *
          ((Math.abs(offset) * SWIPE_CARD_DRAG_ELASTIC) / exitDistance) ** 2,
      5,
    );
    expect(navigate).not.toHaveBeenCalled();
    end(viewport, endX);
    expect(result.current.x.get()).toBe(0);
    expect(result.current.activeTarget?.fileId).toBe(target);
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(target);
    rerender({ fileId: target, loaded: false, enabled: true });
    expect(result.current.activeTarget?.fileId).toBe(target);
    expect(result.current.x.get()).toBe(0);
    rerender({ fileId: target, loaded: true, enabled: true });
    expect(result.current.session).toBeNull();
    expect(result.current.x.get()).toBe(0);
    expect(result.current.tintOpacity.get()).toBe(0);
    expect(result.current.previewScale.get()).toBe(
      1 - SWIPE_CARD_STACK_SCALE_STEP,
    );
  },
);

test.each([
  { direction: "left", distance: 35, commits: false, target: 13 },
  { direction: "left", distance: 36, commits: true, target: 13 },
  { direction: "right", distance: 124, commits: false, target: 11 },
  { direction: "right", distance: 125, commits: true, target: 11 },
] as const)(
  "uses 80% of the saved $direction threshold at $distance pixels",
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

test.each([230, 210, 205, 130, 320, 390, 406, -300])(
  "grows the underneath card toward the full exit distance at x=%s, independently of swipe sensitivity",
  (endX) => {
    act(() => {
      settings.setThreshold("left", 10);
      settings.setThreshold("right", 35);
    });
    const { viewport, result } = setup();
    start(viewport);
    move(viewport, endX);
    const exitDistance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    const progress = Math.min(
      1,
      (Math.abs(endX - 250) * SWIPE_CARD_DRAG_ELASTIC) / exitDistance,
    );
    expect(result.current.previewScale.get()).toBeCloseTo(
      1 -
        SWIPE_CARD_STACK_SCALE_STEP +
        SWIPE_CARD_STACK_SCALE_STEP * progress ** 2,
      5,
    );
  },
);

test.each([
  { progress: 0.25, growth: 0.0625 },
  { progress: 0.5, growth: 0.25 },
  { progress: 0.75, growth: 0.5625 },
  { progress: 1, growth: 1 },
])(
  "accelerates incoming growth at exit progress $progress",
  ({ progress, growth }) => {
    const { viewport, result } = setup();
    const exitDistance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    start(viewport);
    move(viewport, 250 - (progress * exitDistance) / SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.previewScale.get()).toBeCloseTo(
      1 - SWIPE_CARD_STACK_SCALE_STEP + SWIPE_CARD_STACK_SCALE_STEP * growth,
      5,
    );
  },
);

test("shrinks the underneath card again when pulling back or reversing direction", () => {
  const { viewport, result } = setup();
  start(viewport);
  move(viewport, 130);
  const fartherScale = result.current.previewScale.get();
  expect(fartherScale).toBeGreaterThan(1 - SWIPE_CARD_STACK_SCALE_STEP);
  expect(fartherScale).toBeLessThan(1);
  move(viewport, 210);
  const closerScale = result.current.previewScale.get();
  expect(closerScale).toBeLessThan(fartherScale);
  move(viewport, 290);
  expect(result.current.session?.target?.fileId).toBe(11);
  expect(result.current.previewScale.get()).toBeCloseTo(closerScale, 5);
});

test.each(["left", "right"] as const)(
  "ramps intent toward the saved %s threshold and reverses with the drag",
  (direction) => {
    act(() => {
      settings.setThreshold("left", 10);
      settings.setThreshold("right", 35);
    });
    const { viewport, result, navigate } = setup();
    const sign = direction === "left" ? -1 : 1;
    const threshold = direction === "left" ? 32 : 112;
    const midpoint = (1 + MEDIA_SWIPE_INTENT_START) / 2;
    start(viewport);
    for (const [fraction, opacity] of [
      [MEDIA_SWIPE_INTENT_START / 2, 0],
      [MEDIA_SWIPE_INTENT_START, 0],
      [midpoint, 0.5],
      [1, 1],
      [1.5, 1],
      [midpoint, 0.5],
      [MEDIA_SWIPE_INTENT_START / 2, 0],
    ]) {
      move(
        viewport,
        250 + (sign * threshold * fraction) / SWIPE_CARD_DRAG_ELASTIC,
      );
      expect(result.current.tintOpacity.get()).toBeCloseTo(opacity);
    }
    const oppositeThreshold = direction === "left" ? 112 : 32;
    move(
      viewport,
      250 - (sign * oppositeThreshold * midpoint) / SWIPE_CARD_DRAG_ELASTIC,
    );
    expect(result.current.tintOpacity.get()).toBeCloseTo(0.5);
    expect(navigate).not.toHaveBeenCalled();
  },
);

test("continues from the dragged scale on the same timeline as the outgoing exit", async () => {
  const { viewport, result } = setup();
  start(viewport);
  move(viewport, 130);
  const scale = result.current.previewScale.get();
  expect(result.current.tintOpacity.get()).toBe(1);
  expect(scale).toBeLessThan(1);
  end(viewport, 130);
  expect(result.current.entry?.scale).toBe(scale);
  expect(result.current.entry?.startTime).toBe(
    result.current.exits[0].startTime,
  );
  const entry = result.current.entry;
  const activePose = result.current.key;
  expect(result.current.activeTarget?.fileId).toBe(13);
  expect(result.current.previewScale.get()).toBe(
    1 - SWIPE_CARD_STACK_SCALE_STEP,
  );
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(result.current.entry).toBe(entry);
  expect(result.current.key).toBe(activePose);
  expect(result.current.x.get()).toBe(0);
  expect(result.current.previewScale.get()).toBe(
    1 - SWIPE_CARD_STACK_SCALE_STEP,
  );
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
  move(viewport, 320, 150);
  end(viewport, 320);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
});

test.each([-10, -20, 20, -44, 155, -45, 160])(
  "ramps the slight tint toward the saved threshold at offset %s",
  (offset) => {
    act(() => {
      settings.setThreshold("left", 10);
      settings.setThreshold("right", 35);
    });
    const { viewport, result } = setup();
    start(viewport);
    move(viewport, 250 + offset);
    const threshold = offset < 0 ? 32 : 112;
    const opacity = Math.max(
      0,
      Math.min(
        1,
        ((Math.abs(offset) * SWIPE_CARD_DRAG_ELASTIC) / threshold -
          MEDIA_SWIPE_INTENT_START) /
          (1 - MEDIA_SWIPE_INTENT_START),
      ),
    );
    expect(result.current.tintOpacity.get()).toBeCloseTo(opacity);
  },
);

test("removes the tint when dragging back below its intent start or reversing direction", () => {
  act(() => {
    settings.setThreshold("left", 10);
    settings.setThreshold("right", 35);
  });
  const { viewport, result } = setup();
  start(viewport);
  move(viewport, 205);
  expect(result.current.tintOpacity.get()).toBe(1);
  move(
    viewport,
    250 - (32 * MEDIA_SWIPE_INTENT_START) / (2 * SWIPE_CARD_DRAG_ELASTIC),
  );
  expect(result.current.tintOpacity.get()).toBe(0);
  move(viewport, 410);
  expect(result.current.tintOpacity.get()).toBe(1);
  move(
    viewport,
    250 + (112 * MEDIA_SWIPE_INTENT_START) / (2 * SWIPE_CARD_DRAG_ELASTIC),
  );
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
  move(viewport, 170);
  expect(result.current.tintOpacity.get()).toBe(1);
  end(viewport, 170);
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
            getAdjacent: (id: number, direction: "previous" | "next") => ({
              fileId: id + (direction === "previous" ? -1 : 1),
            }),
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
    expect(result.current.activeTarget?.fileId).toBe(13);
    moveDrag();
    await act(() => vi.advanceTimersByTimeAsync(500));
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
          getAdjacent: (id: number, direction: "previous" | "next") => ({
            fileId: id + (direction === "previous" ? -1 : 1),
          }),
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

test("supports mouse drags when virtual touchpads report buttons=0 while still canceling lost desktop releases", async () => {
  const { viewport, navigate } = setup();

  // Virtual touchpad/mouse (e.g. Android DeX) reporting buttons=0 on down and move
  fireEvent.mouseDown(viewport, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 0,
  });
  fireEvent.mouseMove(window, { clientX: 120, clientY: 100, buttons: 0 });
  fireEvent.mouseUp(window, { clientX: 120, clientY: 100, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);

  // Standard desktop mouse: buttons=1 on down, then buttons=0 on move cancels
  navigate.mockClear();
  fireEvent.mouseDown(viewport, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 120, clientY: 100, buttons: 0 });
  fireEvent.mouseUp(window, { clientX: 120, clientY: 100, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
});

test("snaps a short slow drag back without navigating", async () => {
  const { viewport, navigate, result } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(300));
  move(viewport, 235);
  end(viewport, 235);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.x.get()).toBe(0);
  expect(result.current.session).toBeNull();
  expect(navigate).not.toHaveBeenCalled();
});

test("still requires the shorter distance threshold for a fast flick", async () => {
  const { viewport, navigate } = setup();
  start(viewport);
  await act(() => vi.advanceTimersByTimeAsync(40));
  move(viewport, 235);
  end(viewport, 235);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
});

test("rubber-bands at a boundary without a toast or navigation", async () => {
  const { viewport, navigate, result } = setup({ next: false });
  start(viewport);
  move(viewport, 150);
  expect(result.current.x.get()).toBeLessThan(0);
  expect(Math.abs(result.current.x.get())).toBeLessThan(18);
  end(viewport, 150);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(notify).not.toHaveBeenCalled();
  expect(result.current.x.get()).toBe(0);
  expect(navigate).not.toHaveBeenCalled();
});

test.each([
  { input: "mouse", direction: "previous", sign: 1 },
  { input: "touch", direction: "previous", sign: 1 },
  { input: "mouse", direction: "next", sign: -1 },
  { input: "touch", direction: "next", sign: -1 },
] as const)(
  "caps $input pulls beyond the $direction edge without a toast",
  async ({ input, direction, sign }) => {
    const { viewport, result, navigate } = setup({
      previous: direction !== "previous",
      next: direction !== "next",
    });
    if (input === "touch") start(viewport);
    else
      fireEvent.mouseDown(viewport, {
        clientX: 250,
        clientY: 100,
        button: 0,
        buttons: 1,
      });
    let previousPull = 0;
    for (const distance of [100, 1000, 10000]) {
      const clientX = 250 + sign * distance,
        clientY = 100 + distance / 2;
      if (input === "touch") move(viewport, clientX, clientY);
      else fireEvent.mouseMove(window, { clientX, clientY, buttons: 1 });
      const pull = Math.hypot(result.current.x.get(), result.current.y.get());
      expect(pull).toBeGreaterThan(previousPull);
      expect(pull).toBeLessThan(MEDIA_SWIPE_BOUNDARY_MAX_PULL);
      expect(Math.sign(result.current.x.get())).toBe(sign);
      expect(Math.abs(result.current.rotate.get())).toBeLessThanOrEqual(
        Math.min(
          1,
          MEDIA_SWIPE_BOUNDARY_MAX_PULL /
            (400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180)),
        ) * MEDIA_SWIPE_MAX_ROTATION,
      );
      expect(result.current.session?.target).toBeNull();
      expect(result.current.tintOpacity.get()).toBe(0);
      previousPull = pull;
    }
    expect(notify).not.toHaveBeenCalled();
    if (input === "touch") end(viewport, 250 + sign * 10000);
    else
      fireEvent.mouseUp(window, {
        clientX: 250 + sign * 10000,
        clientY: 5100,
        button: 0,
      });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(result.current.x.get()).toBe(0);
    expect(result.current.y.get()).toBe(0);
    expect(result.current.rotate.get()).toBe(0);
    expect(result.current.exits).toHaveLength(0);
    expect(result.current.activeTarget).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  },
);

test.each(["previous", "next"] as const)(
  "immediately restores normal dragging when reversing away from the %s edge",
  async (direction) => {
    const { viewport, result, navigate } = setup({
      previous: direction !== "previous",
      next: direction !== "next",
    });
    const sign = direction === "previous" ? 1 : -1;
    start(viewport);
    move(viewport, 250 + sign * 1000);
    expect(Math.abs(result.current.x.get())).toBeLessThan(
      MEDIA_SWIPE_BOUNDARY_MAX_PULL,
    );
    move(viewport, 250 - sign * 130);
    expect(result.current.x.get()).toBe(-sign * 117);
    expect(result.current.session?.target?.fileId).toBe(
      direction === "previous" ? 13 : 11,
    );
    expect(result.current.tintOpacity.get()).toBe(1);
    end(viewport, 250 - sign * 130);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(
      direction === "previous" ? 13 : 11,
    );
    expect(notify).not.toHaveBeenCalled();
  },
);

test("rubber-bands in both directions for a single-card context", async () => {
  const { viewport, result, navigate } = setup({
    previous: false,
    next: false,
  });
  start(viewport);
  for (const x of [1250, -750]) {
    move(viewport, x);
    expect(result.current.session?.target).toBeNull();
    expect(Math.abs(result.current.x.get())).toBeLessThan(
      MEDIA_SWIPE_BOUNDARY_MAX_PULL,
    );
  }
  expect(notify).not.toHaveBeenCalled();
  end(viewport, -750);
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(result.current.x.get()).toBe(0);
  expect(navigate).not.toHaveBeenCalled();
  expect(notify).not.toHaveBeenCalled();
});

test.each(["previous", "next"] as const)(
  "does not toast for a small nudge past the %s edge",
  async (direction) => {
    const { viewport, navigate } = setup({
      previous: direction !== "previous",
      next: direction !== "next",
    });
    const endX = 250 + (direction === "previous" ? 20 : -20);
    start(viewport);
    move(viewport, endX);
    end(viewport, endX);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(notify).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  },
);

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

test("suppresses the drag's click but accepts a fresh press on the incoming image or its controls", () => {
  const { viewport, result } = setup();
  render(
    <div onClickCapture={result.current.onClickCapture}>
      <button type="button">Control</button>
    </div>,
    { container: viewport },
  );
  const button = viewport.querySelector("button");
  if (!button) throw new Error("Control did not mount");
  start(viewport);
  move(viewport, 130);
  end(viewport, 130);
  expect(fireEvent.click(button)).toBe(false);
  fireEvent.mouseDown(button, {
    button: 0,
    buttons: 1,
    clientX: 100,
    clientY: 100,
  });
  fireEvent.mouseUp(window, { button: 0, clientX: 100, clientY: 100 });
  expect(fireEvent.click(button)).toBe(true);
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
  expect(result.current.entry).toBeNull();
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
  expect(result.current.activeTarget).toBeNull();
});

test("respects reduced motion for settling", async () => {
  reducedMotion.mockReturnValue(true);
  const { viewport, navigate, result } = setup();
  start(viewport);
  move(viewport, 150);
  expect(result.current.previewScale.get()).toBe(1);
  expect(result.current.y.get()).toBe(0);
  expect(result.current.rotate.get()).toBe(0);
  end(viewport, 150);
  expect(result.current.entry).toBeNull();
  expect(result.current.exits).toHaveLength(0);
  await act(() => vi.advanceTimersByTimeAsync(20));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(13);
  expect(result.current.previewScale.get()).toBe(1);
});

test("accepts additional swipes while previous images are loading", async () => {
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
  expect(navigate.mock.calls.map(([id]) => id)).toEqual([12, 11]);
  expect(result.current.activeTarget?.fileId).toBe(11);
});

test("cancels an unfinished slide on unmount", async () => {
  const { viewport, navigate, unmount } = setup();
  start(viewport);
  move(viewport, 150);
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
  fireEvent.mouseMove(window, { clientX: 235, clientY: 100, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 235, clientY: 100, button: 0 });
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
  { endX: 130, endY: 160 },
  { endX: -1000, endY: 200 },
])(
  "derives a lower-pivot arc from horizontal movement to $endX",
  ({ endX, endY }) => {
    const { viewport, result } = setup();
    start(viewport);
    move(viewport, endX, endY);
    const distance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    const rotation =
      Math.max(
        -1,
        Math.min(1, ((endX - 250) * SWIPE_CARD_DRAG_ELASTIC) / distance),
      ) * MEDIA_SWIPE_MAX_ROTATION;
    expect(result.current.x.get()).toBe((endX - 250) * SWIPE_CARD_DRAG_ELASTIC);
    expect(result.current.y.get()).toBeCloseTo(
      300 *
        MEDIA_SWIPE_PIVOT_HEIGHT *
        (1 - Math.cos((rotation * Math.PI) / 180)),
    );
    expect(result.current.rotate.get()).toBeCloseTo(rotation);
  },
);

test.each(["mouse", "touch"])(
  "ignores vertical %s movement and mirrors the lower-pivot arc on reversal",
  (input) => {
    const { viewport, result, navigate } = setup();
    if (input === "touch") start(viewport);
    else
      fireEvent.mouseDown(viewport, {
        clientX: 250,
        clientY: 100,
        button: 0,
        buttons: 1,
      });
    const moveTo = (clientX: number, clientY: number) => {
      if (input === "touch") move(viewport, clientX, clientY);
      else fireEvent.mouseMove(window, { clientX, clientY, buttons: 1 });
    };
    moveTo(130, 140);
    const arcY = result.current.y.get();
    expect(arcY).toBeGreaterThan(0);
    moveTo(130, -200);
    expect(result.current.y.get()).toBe(arcY);
    moveTo(250, 100);
    expect(result.current.x.get()).toBe(0);
    expect(result.current.y.get()).toBe(0);
    expect(result.current.rotate.get()).toBe(0);
    moveTo(370, 0);
    expect(result.current.y.get()).toBe(arcY);
    moveTo(-50, 200);
    expect(result.current.x.get()).toBe(-270);
    const rotation =
      (270 /
        (400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180))) *
      MEDIA_SWIPE_MAX_ROTATION;
    const arcAt270 =
      300 *
      MEDIA_SWIPE_PIVOT_HEIGHT *
      (1 - Math.cos((rotation * Math.PI) / 180));
    expect(result.current.y.get()).toBeCloseTo(arcAt270);
    expect(result.current.rotate.get()).toBeCloseTo(-rotation);
    moveTo(550, 0);
    expect(result.current.x.get()).toBe(270);
    expect(result.current.y.get()).toBeCloseTo(arcAt270);
    expect(result.current.rotate.get()).toBeCloseTo(rotation);
    expect(navigate).not.toHaveBeenCalled();
  },
);

test("caps the whole arc at a navigation boundary without following vertical movement", () => {
  const { viewport, result } = setup({ next: false });
  start(viewport);
  move(viewport, 150, 150);
  const rotation =
    (18 / (400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180))) *
    MEDIA_SWIPE_MAX_ROTATION;
  const verticalPull =
    300 * MEDIA_SWIPE_PIVOT_HEIGHT * (1 - Math.cos((rotation * Math.PI) / 180));
  const damping =
    MEDIA_SWIPE_BOUNDARY_MAX_PULL /
    (MEDIA_SWIPE_BOUNDARY_MAX_PULL + Math.hypot(18, verticalPull));
  expect(result.current.x.get()).toBeCloseTo(-18 * damping);
  expect(result.current.y.get()).toBeCloseTo(verticalPull * damping);
  expect(result.current.rotate.get()).toBeCloseTo(-rotation * damping);
  move(viewport, 150, -500);
  expect(result.current.x.get()).toBeCloseTo(-18 * damping);
  expect(result.current.y.get()).toBeCloseTo(verticalPull * damping);
});

test.each([-1, 1])(
  "continues rotation past the navigation threshold to the exit in direction %s",
  (sign) => {
    const { viewport, result } = setup();
    const distance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    start(viewport);
    let previousRotation = 0;
    for (const x of [100, 200, 300, distance]) {
      move(viewport, 250 + (sign * x) / SWIPE_CARD_DRAG_ELASTIC);
      const rotation = result.current.rotate.get();
      expect(Math.abs(rotation)).toBeGreaterThan(previousRotation);
      expect(rotation).toBeCloseTo(
        (sign * x * MEDIA_SWIPE_MAX_ROTATION) / distance,
      );
      previousRotation = Math.abs(rotation);
    }
    expect(result.current.rotate.get()).toBeCloseTo(
      sign * MEDIA_SWIPE_MAX_ROTATION,
    );
    move(viewport, 250 + sign * 120);
    const releasedRotation = result.current.rotate.get();
    const releasedY = result.current.y.get();
    end(viewport, 250 + sign * 120);
    const exit = result.current.exits[0];
    expect(exit.pose.rotate.get()).toBe(releasedRotation);
    expect(exit.targetRotate).toBe(sign * MEDIA_SWIPE_MAX_ROTATION);
    expect(Math.abs(exit.targetRotate)).toBeGreaterThan(
      Math.abs(releasedRotation),
    );
    expect(exit.targetY).toBeGreaterThan(releasedY);
    expect(exit.targetX).toBe(sign * distance);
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
});

test("vertical movement after horizontal intent cannot trigger navigation", async () => {
  const { viewport, result, navigate } = setup();
  start(viewport);
  move(viewport, 240);
  const arcY = result.current.y.get();
  move(viewport, 240, 400);
  expect(result.current.y.get()).toBe(arcY);
  move(viewport, 235, 400);
  expect(result.current.y.get()).toBeGreaterThan(arcY);
  end(viewport, 235);
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(navigate).not.toHaveBeenCalled();
  expect(result.current.x.get()).toBe(0);
  expect(result.current.y.get()).toBe(0);
  expect(result.current.rotate.get()).toBe(0);
});

test.each([
  { distance: 35, commits: false },
  { distance: 36, commits: true },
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
