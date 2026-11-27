// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isMotionValue, motionValue } from "motion/react";
import {
  DEFAULT_SWIPE_BINDINGS,
  DEFAULT_SWIPE_THRESHOLDS,
} from "@/stores/review-settings-store";
import {
  SWIPE_CARD_EXIT_DURATION,
  SWIPE_CARD_GROWTH_EASING,
  SWIPE_CARD_MAX_ROTATION,
  SWIPE_CARD_ROTATION_DISTANCE,
  SWIPE_CARD_STACK_OFFSET,
} from "@/lib/swipe-card-constants";
import { ReviewSwipeCard } from "./review-swipe-card";
import type { ComponentProps } from "react";
import type * as MotionModule from "motion/react";
import type * as ReviewSettingsModule from "@/stores/review-settings-store";
import type { ReviewSwipeGrowth, SwipeDirection } from "./review-swipe-card";

type MotionDivProps = Omit<
  ComponentProps<typeof MotionModule.motion.div>,
  "style"
> & {
  style?: MotionModule.MotionStyle & {
    opacity?: number | MotionModule.MotionValue<number>;
  };
  "data-review-intent"?: string;
};
const { reducedMotion } = vi.hoisted(() => ({
  reducedMotion: vi.fn(() => false),
}));
const cards = new Map<symbol, MotionDivProps>();
const cues = new Map<symbol, MotionDivProps>();
const nativeAnimations: Array<{
  node: HTMLElement;
  frames: Array<Keyframe>;
  options: KeyframeAnimationOptions;
  active: boolean;
  animation: EventTarget & { startTime: number; cancel: () => void };
}> = [];

vi.mock("motion/react", async (original) => {
  const actual = await original<typeof MotionModule>();
  return {
    ...actual,
    useReducedMotion: reducedMotion,
    animate: (
      animationValue: MotionModule.MotionValue<number>,
      target: number,
      options: { duration: number },
    ) => {
      animationValue.stop();
      const timer = setTimeout(
        () => animationValue.set(target),
        options.duration * 1000,
      );
      const stop = () => clearTimeout(timer);
      vi.spyOn(animationValue, "stop").mockImplementation(stop);
      return { stop };
    },
    motion: {
      div: function MockMotionDiv(props: MotionDivProps) {
        const key = useRef(Symbol());
        if (props.dragControls) cards.set(key.current, props);
        const cue = props["data-review-intent"];
        if (cue) cues.set(key.current, props);
        return (
          <div
            ref={props.ref}
            className={props.className}
            onPointerDown={props.onPointerDown}
            onPointerMove={props.onPointerMove}
            onPointerUp={props.onPointerUp}
            onPointerCancel={props.onPointerCancel}
          >
            {actual.isMotionValue(props.children)
              ? props.children.get()
              : props.children}
          </div>
        );
      },
    },
  };
});
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({ ratingServicesByKey: {} }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useLocalTagServices: () => ({ localTagServicesByKey: {} }),
}));
vi.mock("@/stores/review-settings-store", async (original) => ({
  ...(await original<typeof ReviewSettingsModule>()),
  useReviewShowGestureThresholds: () => false,
  useReviewSwipeThresholds: () => DEFAULT_SWIPE_THRESHOLDS,
}));

vi.setConfig({ testTimeout: 2_000, hookTimeout: 2_000 });

beforeEach(() => {
  cards.clear();
  cues.clear();
  nativeAnimations.length = 0;
  reducedMotion.mockReturnValue(false);
  vi.useFakeTimers({ loopLimit: 1_000 });
  const getStyle = window.getComputedStyle;
  vi.spyOn(window, "getComputedStyle").mockImplementation((node) => {
    const style = getStyle(node);
    const entry = nativeAnimations.find(
      (animation) =>
        animation.active &&
        animation.node === node &&
        animation.frames[0].scale !== undefined,
    );
    if (entry) {
      const sampledStyle = document.createElement("div").style;
      sampledStyle.cssText = style.cssText;
      sampledStyle.scale = String(entry.frames[0].scale);
      return sampledStyle;
    }
    return style;
  });
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: function (
      this: HTMLElement,
      frames: Array<Keyframe>,
      options: KeyframeAnimationOptions,
    ) {
      const animation = Object.assign(new EventTarget(), {
        startTime: 0,
        cancel: () => {
          clearTimeout(timer);
          entry.active = false;
        },
      });
      const entry = { node: this, frames, options, active: true, animation };
      nativeAnimations.push(entry);
      const timer = setTimeout(
        () => animation.dispatchEvent(new Event("finish")),
        Number(options.duration),
      );
      return animation;
    },
  });
});
afterEach(async () => {
  try {
    cleanup();
    await act(() => vi.runOnlyPendingTimersAsync());
  } finally {
    vi.clearAllTimers();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});

test.each([
  { direction: "left", x: -90, y: 0 },
  { direction: "right", x: 90, y: 0 },
  { direction: "up", x: 0, y: -50 },
  { direction: "down", x: 0, y: 50 },
] as const)(
  "keeps the half-strength $direction overlay stable on release",
  async ({ direction, x: dx, y: dy }) => {
    const { card, promote } = setup();
    const x = card(0).style?.x;
    const y = card(0).style?.y;
    if (!isMotionValue(x) || !isMotionValue(y))
      throw new Error("Card motion missing");
    act(() => {
      x.set(dx);
      y.set(dy);
    });
    await act(() => vi.advanceTimersByTimeAsync(100));
    const intent = () =>
      [...cues.values()].find((cue) => cue["data-review-intent"] === direction);
    const before = value(intent()?.style?.opacity);
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(1);
    expect(intent()?.className).toContain("inset-0");
    expect(intent()?.className).toMatch(
      /bg-(primary|destructive|neutral-900)\/40/,
    );
    act(() =>
      card(0).onDragEnd?.(new MouseEvent("mouseup"), {
        point: { x: dx, y: dy },
        delta: { x: dx, y: dy },
        offset: { x: dx * 3, y: dy * 3 },
        velocity: { x: 0, y: 0 },
      }),
    );
    promote(direction);
    await act(() => vi.advanceTimersByTimeAsync(30));
    expect(value(intent()?.style?.opacity)).toBeCloseTo(before, 5);
  },
);

test("keeps the centered pivot across touch grabs and exit", () => {
  const { node, promote } = setup();
  const element = node(0).firstElementChild;
  if (!(element instanceof HTMLElement))
    throw new Error("Card element missing");
  vi.spyOn(node(0), "getBoundingClientRect").mockReturnValue(
    new DOMRect(100, 50, 1200, 800),
  );
  const pointerDown = (x: number, y: number, id: number) => {
    const event = new MouseEvent("pointerdown", {
      bubbles: true,
      clientX: x,
      clientY: y,
    });
    Object.defineProperties(event, {
      pointerType: { value: "touch" },
      pointerId: { value: id },
    });
    fireEvent(element, event);
  };
  pointerDown(400, 250, 1);
  expect(element.style.transformOrigin).toBe("");
  const up = new MouseEvent("pointerup", { bubbles: true });
  Object.defineProperties(up, {
    pointerType: { value: "touch" },
    pointerId: { value: 1 },
  });
  fireEvent(element, up);
  pointerDown(1000, 650, 2);
  expect(element.style.transformOrigin).toBe("");
  promote();
  expect(element.style.transformOrigin).toBe("");
});

test("matches the file viewer's progressive native media reveal", () => {
  const { growth, promote } = setup();
  act(() => growth.set({ gestureId: 1, progress: 0.5 }));
  promote();
  const entry = nativeAnimations.find(
    ({ frames }) => frames[0].scale !== undefined,
  );
  expect(entry).toBeDefined();
  expect(entry?.options.duration).toBe(SWIPE_CARD_EXIT_DURATION * 1000);
  expect(entry?.options.easing).toBe("cubic-bezier(0, 0, 0.58, 1)");
  expect(entry?.frames[0].easing).toBe(
    `cubic-bezier(${SWIPE_CARD_GROWTH_EASING.join(",")})`,
  );
  expect(entry?.frames[0].scale).toBe("0.99");
  expect(entry?.frames.at(-1)?.scale).toBe("1");
  expect(entry?.frames.every((frame) => !("translate" in frame))).toBe(true);
});

test("runs the opaque exit on a native transform timeline within 120 ms", () => {
  const { promote } = setup();
  promote();
  const exit = nativeAnimations.find(
    ({ frames }) => frames[0].transform !== undefined,
  );
  expect(exit).toBeDefined();
  expect(exit?.options.duration).toBeLessThanOrEqual(120);
  expect(exit?.frames.every((frame) => !("opacity" in frame))).toBe(true);
});

test("shares the release timestamp between entry and exit even when rendering is delayed", async () => {
  const { growth, card, promote, onSwipe } = setup();
  const info = {
    point: { x: -300, y: 0 },
    delta: { x: -300, y: 0 },
    offset: { x: -300, y: 0 },
    velocity: { x: -1500, y: 0 },
  };
  act(() => card(0).onDragEnd?.(new MouseEvent("mouseup"), info));
  const startTime = growth.get().releaseTime;
  expect(typeof startTime).toBe("number");
  expect(onSwipe).toHaveBeenCalledExactlyOnceWith("left");
  await act(() => vi.advanceTimersByTimeAsync(30));
  promote();
  expect(nativeAnimations.length).toBeGreaterThanOrEqual(2);
  expect(
    nativeAnimations.every(
      ({ animation }) => animation.startTime === startTime,
    ),
  ).toBe(true);
});

function value(input: unknown) {
  const result = isMotionValue(input) ? input.get() : input;
  if (typeof result === "string") return Number(result);
  if (typeof result !== "number")
    throw new Error("Expected a numeric motion value");
  return result;
}

function setup(width = 1200) {
  const growth = motionValue<ReviewSwipeGrowth>({ gestureId: 0, progress: 0 });
  const onSwipe = vi.fn();
  const onDragStateChange = vi.fn();
  const renderCards = (
    promoted = false,
    exitDirection: SwipeDirection = "left",
    deckWidth = width,
  ) => (
    <>
      {[0, 1, 2].map((index) => (
        <ReviewSwipeCard
          key={index}
          fileId={index + 1}
          isTop={promoted ? index === 1 : index === 0}
          stackIndex={promoted ? Math.max(0, index - 1) : index}
          exitDirection={promoted && index === 0 ? exitDirection : null}
          cardSize={{ width: deckWidth, height: 800 }}
          bindings={DEFAULT_SWIPE_BINDINGS}
          canUndo
          skipAnimationRef={{ current: false }}
          growth={growth}
          onSwipe={onSwipe}
          onDragStateChange={onDragStateChange}
        >
          {(contentRef) => (
            <>
              <div ref={contentRef} data-review-content="">
                Card {index}
              </div>
              <span data-review-badge="">Badge</span>
            </>
          )}
        </ReviewSwipeCard>
      ))}
    </>
  );
  const rendered = render(renderCards());
  const card = (index: number) => [...cards.values()][index];
  const node = (index: number) => {
    const element = rendered.container.querySelector<HTMLElement>(
      `[data-review-card="${index + 1}"]`,
    );
    if (!element) throw new Error("Review card did not mount");
    return element;
  };
  const pose = (index: number) => {
    const content = node(index).querySelector<HTMLElement>(
      "[data-review-content]",
    );
    if (!content) throw new Error("Review media did not mount");
    const style = getComputedStyle(content);
    return {
      scale: Number(style.scale),
      offset: parseFloat(style.translate.split(" ")[1] ?? "0"),
    };
  };
  return {
    growth,
    card,
    onSwipe,
    onDragStateChange,
    node,
    pose,
    promote: (direction: SwipeDirection = "left") =>
      rendered.rerender(renderCards(true, direction)),
    resize: (deckWidth: number) =>
      rendered.rerender(renderCards(false, "left", deckWidth)),
  };
}

test("grows only background media during drag and reverses without committing a decision", () => {
  const { growth, pose, onSwipe } = setup();
  act(() => growth.set({ gestureId: 1, progress: 0 }));
  act(() => growth.set({ gestureId: 1, progress: 0.5 }));
  expect(pose(1).scale).toBeCloseTo(0.99);
  expect(pose(1).offset).toBe(0);
  expect(pose(2).scale).toBeCloseTo(0.99);
  act(() => growth.set({ gestureId: 1, progress: 0.2 }));
  expect(pose(1).scale).toBeCloseTo(0.984);
  act(() => growth.set({ gestureId: 1, progress: 0 }));
  expect(pose(1).scale).toBeCloseTo(0.98);
  expect(pose(1).offset).toBe(0);
  expect(onSwipe).not.toHaveBeenCalled();
});

test("keeps every card frame and badge full size while media grows", () => {
  const { growth, node, pose, promote } = setup();
  const expectFullFrames = () => {
    for (const index of [0, 1, 2]) {
      expect(node(index).style.scale).toBe("");
      expect(node(index).style.translate).toBe("");
      expect(
        node(index)
          .querySelector("[data-review-badge]")
          ?.closest("[data-review-content]"),
      ).toBeNull();
    }
    expect(
      nativeAnimations.every(
        ({ node: animated }) =>
          animated.hasAttribute("data-review-content") ||
          animated
            .closest("[data-review-card]")
            ?.hasAttribute("data-review-exiting"),
      ),
    ).toBe(true);
  };
  expectFullFrames();
  expect(pose(1).scale).toBeCloseTo(0.98);
  expect(pose(2).scale).toBeCloseTo(0.98);
  act(() => growth.set({ gestureId: 1, progress: 0.5 }));
  expectFullFrames();
  promote();
  expectFullFrames();
});

test("uses the file viewer's inset frame instead of a layout border", () => {
  const { card, promote } = setup();
  const expectFrame = () => {
    for (const index of [0, 1, 2]) {
      const classes = card(index).className?.split(" ") ?? [];
      expect(classes).not.toContain("border");
      expect(classes).not.toContain("border-border");
      expect(classes).toContain("inset-ring-1");
      expect(classes).toContain("inset-ring-border");
    }
  };
  expectFrame();
  promote();
  expectFrame();
});

test("clears media scale from a reused loading container when image content mounts", () => {
  const view = (loaded: boolean) => (
    <ReviewSwipeCard
      fileId={1}
      isTop={false}
      stackIndex={1}
      cardSize={{ width: 1200, height: 800 }}
      bindings={DEFAULT_SWIPE_BINDINGS}
      canUndo
      skipAnimationRef={{ current: false }}
      onSwipe={vi.fn()}
    >
      {(contentRef) =>
        loaded ? (
          <div data-review-background="">
            <div ref={contentRef} data-review-content="">
              Image
            </div>
          </div>
        ) : (
          <div
            ref={contentRef}
            data-review-background=""
            data-review-content=""
          >
            Loading
          </div>
        )
      }
    </ReviewSwipeCard>
  );
  const { container, rerender } = render(view(false));
  const background = container.querySelector<HTMLElement>(
    "[data-review-background]",
  );
  expect(background?.style.scale).toBe("0.98");
  rerender(view(true));
  expect(container.querySelector("[data-review-background]")).toBe(background);
  expect(background?.style.scale).toBe("");
  expect(
    background?.querySelector<HTMLElement>("[data-review-content]")?.style
      .scale,
  ).toBe("0.98");
});

test("promotes from the partially revealed size without snapping or remounting", async () => {
  const { growth, node, pose, promote } = setup();
  const originalNode = node(1);
  act(() => growth.set({ gestureId: 1, progress: 0.5 }));
  expect(pose(1).scale).toBeCloseTo(0.99);
  promote();
  expect(node(1)).toBe(originalNode);
  expect(pose(1).scale).toBeCloseTo(0.99);
  await act(() => vi.advanceTimersByTimeAsync(SWIPE_CARD_EXIT_DURATION * 1000));
  expect(pose(1).scale).toBe(1);
  expect(pose(1).offset).toBe(0);
});

test("a new drag starts from the next card's current size during an unfinished promotion", () => {
  const { growth, pose, promote } = setup();
  act(() => growth.set({ gestureId: 1, progress: 0.5 }));
  promote();
  const before = pose(2).scale;
  act(() => growth.set({ gestureId: 2, progress: 0 }));
  expect(pose(2).scale).toBe(before);
  act(() => growth.set({ gestureId: 2, progress: 0.5 }));
  expect(pose(2).scale).toBeCloseTo((before + 1) / 2, 5);
  act(() => growth.set({ gestureId: 2, progress: 0 }));
  expect(pose(2).scale).toBe(before);
});

test("actual drag callbacks scale growth against exit distance rather than the action threshold", () => {
  const { growth, card, onSwipe } = setup();
  const top = card(0);
  const dragX = top.style?.x;
  if (!isMotionValue(dragX)) throw new Error("Top card motion did not mount");
  const info = {
    point: { x: 300, y: 0 },
    delta: { x: 300, y: 0 },
    offset: { x: 300, y: 0 },
    velocity: { x: 0, y: 0 },
  };
  act(() => {
    top.onDragStart?.(new MouseEvent("mousedown"), info);
    dragX.set(300);
    top.onDrag?.(new MouseEvent("mousemove"), info);
  });
  const distance =
    1200 +
    800 * Math.sin((SWIPE_CARD_MAX_ROTATION * Math.PI) / 180) +
    SWIPE_CARD_STACK_OFFSET;
  expect(growth.get().progress).toBeCloseTo((300 / distance) ** 2, 6);
  expect(growth.get().progress).toBeLessThan(1);
  expect(onSwipe).not.toHaveBeenCalled();
});

test.each(["left", "right", "up", "down"] as const)(
  "keeps the %s exit opaque and clears a large rotated deck",
  (direction) => {
    render(
      <ReviewSwipeCard
        fileId={1}
        isTop={false}
        stackIndex={0}
        exitDirection={direction}
        cardSize={{ width: 2400, height: 1400 }}
        bindings={DEFAULT_SWIPE_BINDINGS}
        canUndo
        skipAnimationRef={{ current: false }}
        onSwipe={vi.fn()}
      >
        {(contentRef) => (
          <div ref={contentRef} data-review-content="">
            Image
          </div>
        )}
      </ReviewSwipeCard>,
    );
    const card = [...cards.values()][0];
    const target = nativeAnimations
      .find(({ frames }) => frames[0].transform !== undefined)
      ?.frames.at(-1)?.transform;
    if (typeof target !== "string")
      throw new Error("Expected a native exit animation target");
    const horizontal = direction === "left" || direction === "right";
    const projectedSize = horizontal
      ? 2400 + 1400 * Math.sin((SWIPE_CARD_MAX_ROTATION * Math.PI) / 180)
      : 1400 + 2400 * Math.sin((SWIPE_CARD_MAX_ROTATION * Math.PI) / 180);
    const match = target.match(
      horizontal ? /translateX\((-?[\d.]+)px\)/ : /translateY\((-?[\d.]+)px\)/,
    );
    if (!match) throw new Error("Exit animation did not translate the card");
    const distance = Number(match[1]);
    expect(Math.abs(distance)).toBeGreaterThan(projectedSize);
    expect(card.className).toContain("opacity-100");
    expect(card.animate).toBeUndefined();
    expect(target).toContain(
      `rotate(${direction === "left" ? -SWIPE_CARD_MAX_ROTATION : direction === "right" ? SWIPE_CARD_MAX_ROTATION : 0}deg)`,
    );
    expect(Math.sign(distance)).toBe(
      direction === "left" || direction === "up" ? -1 : 1,
    );
  },
);

test.each([
  { x: -SWIPE_CARD_ROTATION_DISTANCE, y: 400, expected: -12 },
  { x: SWIPE_CARD_ROTATION_DISTANCE / 2, y: 0, expected: 6 },
  { x: SWIPE_CARD_ROTATION_DISTANCE / 2, y: 400, expected: 6 },
  { x: SWIPE_CARD_ROTATION_DISTANCE / 2, y: -400, expected: 6 },
  { x: 0, y: 400, expected: 0 },
  { x: 5000, y: 5000, expected: 12 },
])(
  "preserves phone horizontal-only 12-degree tilt for $x,$y",
  async ({ x: dx, y: dy, expected }) => {
    const { card } = setup(390);
    const x = card(0).style?.x;
    const y = card(0).style?.y;
    if (!isMotionValue(x) || !isMotionValue(y))
      throw new Error("Card motion is missing");
    act(() => {
      x.set(dx);
      y.set(dy);
    });
    await act(() => vi.advanceTimersByTimeAsync(100));
    const rotation = value(card(0).style?.rotate);
    expect(rotation).toBeCloseTo(expected, 5);
  },
);

test.each([
  { width: 390, displacement: 200, expected: 12 },
  { width: 1200, displacement: 200, expected: 4 },
  { width: 1200, displacement: 600, expected: 12 },
  { width: 2400, displacement: 200, expected: 2 },
  { width: 2400, displacement: -600, expected: -6 },
  { width: 2400, displacement: 1200, expected: 12 },
  { width: 2400, displacement: 4000, expected: 12 },
])(
  "scales tilt to deck width $width at displacement $displacement",
  async ({ width, displacement, expected }) => {
    const { card } = setup(width);
    const x = card(0).style?.x;
    if (!isMotionValue(x)) throw new Error("Card motion is missing");
    act(() => x.set(displacement));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(value(card(0).style?.rotate)).toBeCloseTo(expected, 5);
  },
);

test("notifies the backing viewport at drag start and on both cancellation and commitment", () => {
  const { card, onSwipe, onDragStateChange } = setup();
  const top = card(0);
  const info = {
    point: { x: 100, y: 0 },
    delta: { x: 100, y: 0 },
    offset: { x: 100, y: 0 },
    velocity: { x: 0, y: 0 },
  };
  act(() => {
    top.onDragStart?.(new MouseEvent("mousedown"), info);
    top.onDragEnd?.(new MouseEvent("mouseup"), info);
  });
  expect(onDragStateChange.mock.calls).toEqual([
    [1, true],
    [1, false],
  ]);
  expect(onSwipe).not.toHaveBeenCalled();
  onDragStateChange.mockClear();
  act(() => {
    top.onDragStart?.(new MouseEvent("mousedown"), info);
    top.onDragEnd?.(new MouseEvent("mouseup"), {
      ...info,
      offset: { x: 300, y: 0 },
    });
  });
  expect(onDragStateChange.mock.calls).toEqual([
    [1, true],
    [1, false],
  ]);
  expect(onSwipe).toHaveBeenCalledExactlyOnceWith("right");
});

test("updates rotation when the measured deck width changes", async () => {
  const { card, resize } = setup(390);
  const x = card(0).style?.x;
  if (!isMotionValue(x)) throw new Error("Card motion is missing");
  act(() => x.set(200));
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(value(card(0).style?.rotate)).toBeCloseTo(12, 5);
  resize(2400);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(value(card(0).style?.rotate)).toBeCloseTo(2, 5);
  resize(1200);
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(value(card(0).style?.rotate)).toBeCloseTo(4, 5);
});

test("does not add drag growth or rotation with reduced motion", () => {
  reducedMotion.mockReturnValue(true);
  const { growth, card, pose } = setup();
  act(() => growth.set({ gestureId: 1, progress: 0.8 }));
  expect(pose(1).scale).toBe(1);
  expect(value(card(0).style?.rotate)).toBe(0);
});

test.each(["reduced motion", "instant action"])(
  "completes an exit immediately for %s without waiting for an animation callback",
  (mode) => {
    reducedMotion.mockReturnValue(mode === "reduced motion");
    const onExitComplete = vi.fn();
    render(
      <ReviewSwipeCard
        fileId={1}
        isTop={false}
        stackIndex={0}
        exitDirection="up"
        cardSize={{ width: 1200, height: 800 }}
        bindings={DEFAULT_SWIPE_BINDINGS}
        canUndo
        skipAnimationRef={{ current: mode === "instant action" }}
        onSwipe={vi.fn()}
        onExitComplete={onExitComplete}
      >
        {(contentRef) => (
          <div ref={contentRef} data-review-content="">
            Image
          </div>
        )}
      </ReviewSwipeCard>,
    );
    expect(onExitComplete).toHaveBeenCalledExactlyOnceWith();
  },
);

test("delays mouse swipe drag until pointer movement crosses slop distance so double-tap-and-hold works", () => {
  const { card, node } = setup();
  const top = card(0);
  if (!top.dragControls) throw new Error("Card dragControls missing");
  const startSpy = vi.spyOn(top.dragControls, "start");
  const element = node(0).firstElementChild;
  if (!(element instanceof HTMLElement))
    throw new Error("Card element missing");

  const dispatchPointer = (
    type: "pointerdown" | "pointermove" | "pointerup",
    x: number,
    y: number,
    buttons = 1,
  ) => {
    const event = new MouseEvent(type, {
      bubbles: true,
      clientX: x,
      clientY: y,
      button: 0,
      buttons,
    });
    Object.defineProperties(event, {
      pointerType: { value: "mouse" },
      pointerId: { value: 1 },
    });
    fireEvent(element, event);
  };

  // First tap (no drag)
  dispatchPointer("pointerdown", 400, 300, 1);
  dispatchPointer("pointerup", 400, 300, 0);
  expect(startSpy).not.toHaveBeenCalled();

  // Second press + sub-threshold jitter (still no drag)
  dispatchPointer("pointerdown", 400, 300, 1);
  dispatchPointer("pointermove", 403, 300, 1);
  expect(startSpy).not.toHaveBeenCalled();

  // Deliberate drag starts cleanly (including virtual mice that report buttons: 0)
  dispatchPointer("pointermove", 420, 300, 1);
  expect(startSpy).toHaveBeenCalledTimes(1);
  dispatchPointer("pointerup", 420, 300, 0);

  // Virtual mouse (e.g. Android DeX) with buttons: 0 on both down & move still starts drag
  startSpy.mockClear();
  dispatchPointer("pointerdown", 400, 300, 0);
  dispatchPointer("pointermove", 420, 300, 0);
  expect(startSpy).toHaveBeenCalledTimes(1);
});
