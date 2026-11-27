// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useCallback, useLayoutEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  SWIPE_DIRECTIONS,
  useReviewShowGestureThresholds,
  useReviewSwipeThresholds,
} from "@/stores/review-settings-store";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import { cn } from "@/lib/utils";
import {
  SWIPE_CARD_DRAG_ELASTIC as DRAG_ELASTIC,
  SWIPE_CARD_MAX_ROTATION as MAX_ROTATION,
  SWIPE_CARD_INTENT_START as OVERLAY_START,
  SWIPE_CARD_EXIT_DURATION,
  SWIPE_CARD_GROWTH_EASING,
  SWIPE_CARD_RETURN_DURATION,
  SWIPE_CARD_ROTATION_DISTANCE,
  SWIPE_CARD_STACK_SCALE_STEP,
} from "@/lib/swipe-card-constants";
import { getSwipeBindingOverlayDescriptor } from "./review-swipe-descriptors";
import { ReviewThresholdOverlay } from "./review-threshold-overlay";
import type { MotionValue, PanInfo } from "motion/react";
import type { RefCallback } from "react";
import type {
  SwipeBindings,
  SwipeDirection,
  SwipeThresholds,
} from "@/stores/review-settings-store";

// Re-export SwipeDirection for consumers that import from this file
export type { SwipeDirection } from "@/stores/review-settings-store";

/** Vertical overlay starts later and ramps faster (higher = later start) */
const VERTICAL_OVERLAY_START = 0.6;
/** Pointer movement (px) before we start a swipe drag */
const SWIPE_START_DISTANCE = 6;
const EXIT_CLEARANCE_PX = 8;
const EXIT_TIMING = {
  duration: 120,
  easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  fill: "both",
} satisfies KeyframeAnimationOptions;
const ENTRY_TIMING = {
  duration: SWIPE_CARD_EXIT_DURATION * 1000,
  easing: "cubic-bezier(0, 0, 0.58, 1)",
  fill: "both",
} satisfies KeyframeAnimationOptions;

/**
 * CSS selector for interactive elements that should block swipe initiation.
 * Covers media player controls, standard form elements, and ARIA roles.
 */
const INTERACTIVE_ELEMENT_SELECTOR =
  ".video-controls, .audio-controls, .media-time-slider, .media-volume-slider, button, a, input, textarea, select, [role='slider'], [role='button'], [role='menu']";

/**
 * Determine which swipe direction we're in based on coordinates.
 * Zone boundaries are diagonal lines from threshold corners to image corners.
 * Returns null if no threshold is crossed.
 */
function getSwipeDirection(
  xVal: number,
  yVal: number,
  thresholds: SwipeThresholds,
  cardSize: CardSize,
): SwipeDirection | null {
  if (cardSize.width <= 0 || cardSize.height <= 0) return null;

  const absX = Math.abs(xVal);
  const absY = Math.abs(yVal);

  // Get thresholds based on which direction the point is in
  const horizontalThresholdPercent =
    xVal < 0 ? thresholds.left : thresholds.right;
  const verticalThresholdPercent = yVal < 0 ? thresholds.up : thresholds.down;

  const halfW = cardSize.width / 2;
  const halfH = cardSize.height / 2;
  const horizontalThreshold =
    (cardSize.width * horizontalThresholdPercent) / 100;
  const verticalThreshold = (cardSize.height * verticalThresholdPercent) / 100;

  // Check if we've crossed any threshold
  const crossedHorizontal = absX >= horizontalThreshold;
  const crossedVertical = absY >= verticalThreshold;

  if (!crossedHorizontal && !crossedVertical) return null;

  // The zone boundary is the line from threshold corner to image corner.
  // We use cross product to determine which side of this diagonal the point is on.
  // Vector from threshold corner to image corner
  const edgeX = halfW - horizontalThreshold;
  const edgeY = halfH - verticalThreshold;

  // Vector from threshold corner to current point
  const pointX = absX - horizontalThreshold;
  const pointY = absY - verticalThreshold;

  // Cross product: positive means point is above the diagonal (vertical zone)
  const cross = edgeX * pointY - edgeY * pointX;

  // If cross >= 0, we're in vertical zone; if cross < 0, we're in horizontal zone
  if (crossedVertical && (!crossedHorizontal || cross >= 0)) {
    return yVal < 0 ? "up" : "down";
  }

  // Horizontal
  if (crossedHorizontal) {
    return xVal < 0 ? "left" : "right";
  }

  return null;
}

/** Calculate overlay opacity for a direction based on progress toward threshold */
function getDirectionOpacity(
  xVal: number,
  yVal: number,
  direction: SwipeDirection,
  thresholds: SwipeThresholds,
  cardSize: CardSize,
): number {
  if (cardSize.width <= 0 || cardSize.height <= 0) return 0;

  // Get thresholds based on which direction the point is in
  const horizontalThresholdPercent =
    xVal < 0 ? thresholds.left : thresholds.right;
  const verticalThresholdPercent = yVal < 0 ? thresholds.up : thresholds.down;

  const horizontalThreshold =
    (cardSize.width * horizontalThresholdPercent) / 100;
  const verticalThreshold = (cardSize.height * verticalThresholdPercent) / 100;
  const horizontalStart = horizontalThreshold * OVERLAY_START;
  const verticalStart = verticalThreshold * VERTICAL_OVERLAY_START;

  // Calculate progress for each axis
  const absX = Math.abs(xVal);
  const absY = Math.abs(yVal);

  const horizontalRange = horizontalThreshold - horizontalStart;
  const verticalRange = verticalThreshold - verticalStart;

  const horizontalProgress =
    absX <= horizontalStart
      ? 0
      : horizontalRange <= 0
        ? 1
        : (absX - horizontalStart) / horizontalRange;

  const verticalProgress =
    absY <= verticalStart
      ? 0
      : verticalRange <= 0
        ? 1
        : (absY - verticalStart) / verticalRange;

  // Use same cross-product logic as getSwipeDirection to determine zone
  const halfW = cardSize.width / 2;
  const halfH = cardSize.height / 2;
  const edgeX = halfW - horizontalThreshold;
  const edgeY = halfH - verticalThreshold;
  const pointX = absX - horizontalThreshold;
  const pointY = absY - verticalThreshold;
  const cross = edgeX * pointY - edgeY * pointX;

  const verticalWins = cross >= 0;
  const horizontalWins = cross < 0;

  switch (direction) {
    case "up": {
      if (!verticalWins || yVal >= 0) return 0;
      return Math.min(1, verticalProgress);
    }
    case "down": {
      if (!verticalWins || yVal <= 0) return 0;
      return Math.min(1, verticalProgress);
    }
    case "left": {
      if (!horizontalWins || xVal >= 0) return 0;
      return Math.min(1, horizontalProgress);
    }
    case "right": {
      if (!horizontalWins || xVal <= 0) return 0;
      return Math.min(1, horizontalProgress);
    }
  }
}

/** Card dimensions for threshold calculations */
export interface CardSize {
  width: number;
  height: number;
}

export interface ReviewSwipeGrowth {
  gestureId: number;
  progress: number;
  releaseTime?: number;
}

export interface ReviewSwipeCardProps {
  /** The file ID being displayed */
  fileId: number;
  /** Whether this is the top card (interactive) */
  isTop: boolean;
  /** Stack position (0 = top, 1 = second, etc.) */
  stackIndex: number;
  /** Card dimensions for calculating percentage-based thresholds */
  cardSize: CardSize;
  /** Content to render inside the card */
  children: (contentRef: RefCallback<HTMLDivElement>) => React.ReactNode;
  /** Current swipe bindings for overlay display */
  bindings: SwipeBindings;
  /** Whether undo is available (history has entries) */
  canUndo: boolean;
  /** Exit direction for animation (triggers exit when set) */
  exitDirection?: SwipeDirection | null;
  /** Whether swipe gestures are enabled */
  gesturesEnabled?: boolean;
  /** Ref controlling whether to skip transition animations */
  skipAnimationRef: React.RefObject<boolean>;
  /** Shared visual progress for the cards underneath the active drag. */
  growth?: MotionValue<ReviewSwipeGrowth>;
  /** Callback when swipe completes with a direction (only called if direction has a binding) */
  onSwipe: (direction: SwipeDirection) => void;
  onDragStateChange?: (fileId: number, dragging: boolean) => void;
  /** Callback when exit animation completes */
  onExitComplete?: () => void;
}

/** Get exit animation coordinates based on direction */
function getExitCoords(
  direction: SwipeDirection,
  cardSize: CardSize,
  maxRotation = MAX_ROTATION,
) {
  const rotation = Math.sin((maxRotation * Math.PI) / 180);
  const horizontal =
    cardSize.width + cardSize.height * rotation + EXIT_CLEARANCE_PX;
  const vertical =
    cardSize.height + cardSize.width * rotation + EXIT_CLEARANCE_PX;
  switch (direction) {
    case "left":
      return { x: -horizontal, y: 0 };
    case "right":
      return { x: horizontal, y: 0 };
    case "up":
      return { x: 0, y: -vertical };
    case "down":
      return { x: 0, y: vertical };
  }
}

export const ReviewSwipeCard = memo(function ReviewSwipeCardMemo({
  fileId,
  isTop,
  stackIndex,
  cardSize,
  children,
  bindings,
  canUndo,
  exitDirection,
  gesturesEnabled = true,
  skipAnimationRef,
  growth,
  onSwipe,
  onDragStateChange,
  onExitComplete,
}: ReviewSwipeCardProps) {
  const isExiting = exitDirection != null;
  const reducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const pullProgress = useMotionValue(0);
  const [contentNode, setContentNode] = useState<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const contentAnimationRef = useRef<Animation | null>(null);
  const releasePoseRef = useRef<{
    x: number;
    y: number;
    rotate: number;
    startTime: number;
    intent: number;
  } | null>(null);
  const onExitCompleteRef = useRef(onExitComplete);
  onExitCompleteRef.current = onExitComplete;
  const [isPinching, setIsPinching] = useState(false);
  // Prevent accidental swipe when a pinch gesture ends.
  // We require all touch pointers to lift before allowing a swipe to complete.
  const activeTouchPointersRef = useRef(new Set<number>());
  const pinchCooldownRef = useRef(false);
  const pendingSwipeRef = useRef<{
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    hadPrimaryButton: boolean;
    eligible: boolean;
    started: boolean;
  } | null>(null);

  // Get threshold settings from store (percentages)
  const showGestureThresholds = useReviewShowGestureThresholds();
  const thresholds = useReviewSwipeThresholds();
  const { ratingServicesByKey } = useRatingServices();
  const { localTagServicesByKey } = useLocalTagServices();

  const rotationDistance = Math.max(
    SWIPE_CARD_ROTATION_DISTANCE,
    cardSize.width / 2,
  );
  const rotate = useTransform(
    x,
    [-rotationDistance, 0, rotationDistance],
    [-MAX_ROTATION, 0, MAX_ROTATION],
  );

  // Calculate opacity for intent overlays per direction
  const leftOpacity = useTransform(x, (xVal) =>
    getDirectionOpacity(xVal, y.get(), "left", thresholds, cardSize),
  );
  const rightOpacity = useTransform(x, (xVal) =>
    getDirectionOpacity(xVal, y.get(), "right", thresholds, cardSize),
  );
  const upOpacity = useTransform(y, (yVal) =>
    getDirectionOpacity(x.get(), yVal, "up", thresholds, cardSize),
  );
  const downOpacity = useTransform(y, (yVal) =>
    getDirectionOpacity(x.get(), yVal, "down", thresholds, cardSize),
  );

  // Map direction to opacity motion value
  const directionOpacities: Record<SwipeDirection, MotionValue<number>> = {
    left: leftOpacity,
    right: rightOpacity,
    up: upOpacity,
    down: downOpacity,
  };

  const targetScale =
    isTop || isExiting || reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP;
  const scale = useMotionValue(targetScale);
  const growthStartRef = useRef({
    gestureId: -1,
    scale: targetScale,
  });
  const instant = skipAnimationRef.current || !!reducedMotion;
  const captureContentScale = useCallback(() => {
    const animation = contentAnimationRef.current;
    if (!animation) return;
    const node = contentNode;
    if (node) {
      const style = getComputedStyle(node);
      const currentScale = Number(style.scale);
      scale.set(currentScale);
    }
    animation.cancel();
    contentAnimationRef.current = null;
  }, [contentNode, scale]);
  useLayoutEffect(() => {
    const node = contentNode;
    if (!node) return;
    const updateScale = (value: number) => {
      node.style.scale = String(value);
    };
    updateScale(scale.get());
    const stopScale = scale.on("change", updateScale);
    return () => {
      stopScale();
      node.style.removeProperty("scale");
    };
  }, [contentNode, scale]);
  useLayoutEffect(() => {
    const node = contentNode;
    if (!node || isExiting) return;
    captureContentScale();
    const fromScale = scale.get();
    scale.set(targetScale);
    if (instant || fromScale === targetScale) return;
    const animation = node.animate(
      [
        {
          scale: String(fromScale),
          easing: `cubic-bezier(${SWIPE_CARD_GROWTH_EASING.join(",")})`,
        },
        { scale: String(targetScale) },
      ],
      ENTRY_TIMING,
    );
    animation.startTime = growth?.get().releaseTime ?? performance.now();
    contentAnimationRef.current = animation;
    animation.addEventListener(
      "finish",
      () => {
        if (contentAnimationRef.current !== animation) return;
        animation.cancel();
        contentAnimationRef.current = null;
      },
      { once: true },
    );
    return captureContentScale;
  }, [
    captureContentScale,
    contentNode,
    growth,
    isExiting,
    instant,
    scale,
    targetScale,
  ]);
  useLayoutEffect(() => {
    if (!isExiting) return;
    if (instant) {
      onExitCompleteRef.current?.();
      return;
    }
    const node = cardRef.current;
    if (!node) return;
    const pose = releasePoseRef.current ?? {
      x: x.get(),
      y: y.get(),
      rotate: rotate.get(),
      startTime: performance.now(),
    };
    x.stop();
    y.stop();
    x.set(pose.x);
    y.set(pose.y);
    const targetRotate =
      exitDirection === "left"
        ? -MAX_ROTATION
        : exitDirection === "right"
          ? MAX_ROTATION
          : 0;
    const exitCoords = getExitCoords(exitDirection, cardSize);
    const animation = node.animate(
      [
        {
          transform: `translateX(${pose.x}px) translateY(${pose.y}px) rotate(${pose.rotate}deg)`,
        },
        {
          transform: `translateX(${exitCoords.x}px) translateY(${exitCoords.y}px) rotate(${targetRotate}deg)`,
        },
      ],
      EXIT_TIMING,
    );
    animation.startTime = pose.startTime;
    animation.addEventListener("finish", () => onExitCompleteRef.current?.(), {
      once: true,
    });
    return () => {
      animation.cancel();
    };
  }, [
    isExiting,
    instant,
    exitDirection,
    cardSize.width,
    cardSize.height,
    x,
    y,
    rotate,
  ]);
  useLayoutEffect(() => {
    if (!growth || isTop || isExiting || reducedMotion) return;
    return growth.on("change", ({ gestureId, progress }) => {
      if (growthStartRef.current.gestureId !== gestureId) {
        captureContentScale();
        growthStartRef.current = {
          gestureId,
          scale: scale.get(),
        };
      }
      const start = growthStartRef.current;
      scale.set(start.scale + (1 - start.scale) * progress);
    });
  }, [growth, captureContentScale, isTop, isExiting, reducedMotion, scale]);
  useMotionValueEvent(pullProgress, "change", (progress) => {
    if (growth && isTop && !isExiting && !reducedMotion)
      growth.set({ gestureId: growth.get().gestureId, progress });
  });

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    // Ignore drag end if we just finished pinching
    if (pinchCooldownRef.current) {
      return;
    }

    const { offset } = info;
    // Scale offset by drag elasticity to get the visual position
    // (the card doesn't follow the finger exactly due to elasticity)
    const visualX = offset.x * DRAG_ELASTIC;
    const visualY = offset.y * DRAG_ELASTIC;
    const direction = getSwipeDirection(visualX, visualY, thresholds, cardSize);
    onDragStateChange?.(fileId, false);

    // Only trigger if direction crossed threshold
    if (direction && !(bindings[direction].fileAction === "undo" && !canUndo)) {
      const startTime = performance.now();
      releasePoseRef.current = {
        x: x.get(),
        y: y.get(),
        rotate: rotate.get(),
        startTime,
        intent: directionOpacities[direction].get(),
      };
      growth?.set({ ...growth.get(), releaseTime: startTime });
      onSwipe(direction);
    } else {
      animate(pullProgress, 0, {
        duration: reducedMotion ? 0 : SWIPE_CARD_RETURN_DURATION,
        ease: "easeOut",
      });
    }
  };

  // Exiting cards need highest z-index to stay on top during animation
  const zIndex = isExiting ? 20 : 10 - stackIndex;

  return (
    <div
      data-review-card={fileId}
      data-review-exiting={isExiting || undefined}
      inert={isExiting}
      className={cn(
        "absolute inset-0",
        // Exiting cards must not capture pointer events - let them pass through to the new top card
        isExiting ? "pointer-events-none" : "pointer-events-auto",
      )}
      style={{ zIndex }}
    >
      {/* Debug zone visualization - shows threshold areas and lines from center */}
      {showGestureThresholds && isTop && (
        <ReviewThresholdOverlay
          x={x}
          y={y}
          cardSize={cardSize}
          thresholds={thresholds}
        />
      )}
      <motion.div
        key={fileId}
        ref={cardRef}
        className={cn(
          "bg-background inset-ring-border absolute inset-0 touch-none overflow-hidden rounded-lg opacity-100 shadow-lg inset-ring-1",
          isTop && gesturesEnabled
            ? "cursor-grab active:cursor-grabbing"
            : "pointer-events-none",
        )}
        style={{
          x,
          y,
          rotate: reducedMotion ? 0 : rotate,
        }}
        drag={isTop && !isExiting && gesturesEnabled && !isPinching}
        dragListener={false}
        dragControls={dragControls}
        dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
        dragElastic={DRAG_ELASTIC}
        onDragStart={() => {
          onDragStateChange?.(fileId, true);
          releasePoseRef.current = null;
          pullProgress.stop();
          growth?.set({ gestureId: growth.get().gestureId + 1, progress: 0 });
          pullProgress.set(0);
        }}
        onDrag={() => {
          if (reducedMotion) return;
          const exit = getExitCoords("right", cardSize);
          const verticalExit = getExitCoords("down", cardSize);
          const progress = Math.min(
            1,
            Math.max(
              Math.abs(x.get()) / exit.x,
              Math.abs(y.get()) / verticalExit.y,
            ),
          );
          pullProgress.set(progress * progress);
        }}
        onDragEnd={handleDragEnd}
        onPointerMove={(e) => {
          if (!isTop || isExiting || !gesturesEnabled) return;
          if (isPinching || pinchCooldownRef.current) return;

          const pending = pendingSwipeRef.current;
          if (!pending) return;
          if (pending.pointerId !== e.pointerId) return;
          if (!pending.eligible || pending.started) return;

          if (
            pending.pointerType !== "touch" &&
            pending.hadPrimaryButton &&
            (e.buttons & 1) === 0
          ) {
            pendingSwipeRef.current = null;
            return;
          }

          const dx = e.clientX - pending.startX;
          const dy = e.clientY - pending.startY;
          const distance = Math.hypot(dx, dy);

          if (distance < SWIPE_START_DISTANCE) return;

          // Now that we know this is a deliberate swipe, start drag.
          // Avoid setting pointer capture for touch so nested pinch handlers
          // keep receiving pointer moves; capture mouse/pen so fast drags stay locked.
          if (pending.pointerType !== "touch") {
            // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
            (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
          }
          dragControls.start(e, { snapToCursor: false });
          pendingSwipeRef.current = { ...pending, started: true };
        }}
        onPointerUp={(e) => {
          const pending = pendingSwipeRef.current;
          if (pending?.pointerId === e.pointerId) {
            pendingSwipeRef.current = null;
          }

          if (e.pointerType !== "touch") return;
          activeTouchPointersRef.current.delete(e.pointerId);

          if (activeTouchPointersRef.current.size < 2 && isPinching) {
            setIsPinching(false);
            // Reset position to prevent accidental swipe from pinch offset
            animate(x, 0, { duration: 0.15 });
            animate(y, 0, { duration: 0.15 });
          }

          // Only re-enable swipes once all touch pointers are lifted.
          if (activeTouchPointersRef.current.size === 0) {
            pinchCooldownRef.current = false;
          }
        }}
        onPointerCancel={(e) => {
          const pending = pendingSwipeRef.current;
          if (pending?.pointerId === e.pointerId) {
            pendingSwipeRef.current = null;
          }

          if (isTop && !isExiting) {
            onDragStateChange?.(fileId, false);
            animate(pullProgress, 0, {
              duration: reducedMotion ? 0 : SWIPE_CARD_RETURN_DURATION,
              ease: "easeOut",
            });
          }
          if (e.pointerType !== "touch") return;
          activeTouchPointersRef.current.delete(e.pointerId);

          if (activeTouchPointersRef.current.size < 2 && isPinching) {
            setIsPinching(false);
            animate(x, 0, { duration: 0.15 });
            animate(y, 0, { duration: 0.15 });
          }

          if (activeTouchPointersRef.current.size === 0) {
            pinchCooldownRef.current = false;
          }
        }}
        onPointerDown={(e) => {
          if (!isTop || isExiting || !gesturesEnabled) return;

          if (e.pointerType === "touch") {
            const target = e.target as HTMLElement;
            // Don't start swiping when interacting with actual media control elements.
            // Be specific: exclude buttons, sliders, interactive elements - NOT entire overlays.
            // Only the controls bar blocks swiping, not the full player area.
            // Check BEFORE adding to activeTouchPointersRef - if we bail out early,
            // onPointerUp may fire on the control instead of our element, leaving stale IDs.
            if (target.closest(INTERACTIVE_ELEMENT_SELECTOR)) {
              pendingSwipeRef.current = null;
              return;
            }

            // Don't start swiping when image viewer is in pan mode (zoomed in)
            if (target.closest("[data-pan-mode]")) {
              pendingSwipeRef.current = null;
              return;
            }

            activeTouchPointersRef.current.add(e.pointerId);

            // Two-finger gesture: treat as pinch, block swipe + swipe completion
            if (activeTouchPointersRef.current.size >= 2) {
              setIsPinching(true);
              pinchCooldownRef.current = true;
              // If a swipe drag was started by the first finger, cancel it immediately.
              dragControls.cancel();
              onDragStateChange?.(fileId, false);
              x.stop();
              y.stop();
              animate(pullProgress, 0, {
                duration: reducedMotion ? 0 : SWIPE_CARD_RETURN_DURATION,
                ease: "easeOut",
              });
              pendingSwipeRef.current = null;
              return;
            }

            // If we are in the post-pinch cooldown, require a full lift before swiping.
            if (pinchCooldownRef.current) {
              return;
            }

            // Touch: delay starting drag until the finger moves a bit.
            pendingSwipeRef.current = {
              pointerId: e.pointerId,
              pointerType: e.pointerType,
              startX: e.clientX,
              startY: e.clientY,
              hadPrimaryButton: false,
              eligible: true,
              started: false,
            };
            return;
          }

          if (e.button !== 0 || isPinching) return;

          const target = e.target as HTMLElement;
          // Don't start swiping when interacting with actual media control elements.
          // Be specific: exclude buttons, sliders, interactive elements - NOT entire overlays.
          // Only the controls bar blocks swiping, not the full player area.
          if (target.closest(INTERACTIVE_ELEMENT_SELECTOR)) {
            pendingSwipeRef.current = null;
            return;
          }

          // Don't start swiping when image viewer is in pan mode (zoomed in)
          if (target.closest("[data-pan-mode]")) {
            pendingSwipeRef.current = null;
            return;
          }

          // Delay mouse/pen drag until movement exceeds the slop distance so quick
          // clicks and double-tap-and-hold touchpad drags both work reliably.
          pendingSwipeRef.current = {
            pointerId: e.pointerId,
            pointerType: e.pointerType,
            startX: e.clientX,
            startY: e.clientY,
            hadPrimaryButton: (e.buttons & 1) !== 0,
            eligible: true,
            started: false,
          };
        }}
        initial={false}
        animate={isExiting ? undefined : { x: 0, y: 0 }}
        transition={
          instant
            ? { duration: 0 }
            : { duration: SWIPE_CARD_RETURN_DURATION, ease: "easeOut" }
        }
      >
        {/* Card content */}
        <div className="relative h-full w-full overflow-hidden">
          {children(setContentNode)}

          {/* Intent overlays - show on top card during drag, or locked during exit */}
          {(isTop || isExiting) &&
            SWIPE_DIRECTIONS.map((direction) => {
              const binding = bindings[direction];

              const descriptor = getSwipeBindingOverlayDescriptor(
                binding,
                ratingServicesByKey,
                localTagServicesByKey,
              );
              const Icon = descriptor.icon;
              const opacity = isExiting
                ? exitDirection === direction
                  ? (releasePoseRef.current?.intent ??
                    directionOpacities[direction].get())
                  : 0
                : directionOpacities[direction];

              // Undo-bound direction with nothing to undo: show disabled overlay
              const isDisabledUndo = binding.fileAction === "undo" && !canUndo;

              return (
                <IntentOverlay
                  key={direction}
                  direction={direction}
                  opacity={opacity}
                  className={cn(
                    descriptor.bgClass,
                    isDisabledUndo && "opacity-60 grayscale",
                  )}
                >
                  <div
                    className={cn(
                      "flex flex-col items-center gap-2",
                      descriptor.textClass,
                    )}
                  >
                    <Icon aria-hidden="true" className="size-16" />
                    <span className="text-center text-lg font-semibold whitespace-pre-line">
                      {isDisabledUndo ? "Nothing to undo" : descriptor.label}
                    </span>
                  </div>
                </IntentOverlay>
              );
            })}
        </div>
      </motion.div>
    </div>
  );
});

/** Intent overlay component */
function IntentOverlay({
  direction,
  opacity,
  className,
  children,
}: {
  direction: SwipeDirection;
  opacity: MotionValue<number> | number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.div
      data-review-intent={direction}
      className={cn(
        "pointer-events-none absolute inset-0 flex items-center justify-center",
        className,
      )}
      style={{ opacity } as React.CSSProperties}
    >
      {children}
    </motion.div>
  );
}
