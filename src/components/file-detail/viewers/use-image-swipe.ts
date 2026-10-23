// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  animate,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { toast } from "sonner";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import {
  SWIPE_CARD_DRAG_ELASTIC,
  SWIPE_CARD_EXIT_DURATION,
  SWIPE_CARD_MAX_ROTATION,
  SWIPE_CARD_RETURN_DURATION,
  SWIPE_CARD_ROTATION_DISTANCE,
  SWIPE_CARD_STACK_SCALE_STEP,
} from "@/lib/swipe-card-constants";
import { useReviewThreshold } from "@/stores/review-settings-store";

export interface ImageSwipeTarget {
  fileId: number;
  metadata?: FileMetadata;
}

export interface ImageSwipeNavigation {
  previous: ImageSwipeTarget | null;
  next: ImageSwipeTarget | null;
  navigate: (fileId: number) => Promise<void>;
}

interface SwipeSession {
  sourceId: number;
  previous: ImageSwipeTarget | null;
  next: ImageSwipeTarget | null;
  target: ImageSwipeTarget | null;
  direction: "previous" | "next";
  pendingId: number | null;
  width: number;
  height: number;
}

interface SwipeOptions {
  viewport: HTMLElement | null;
  fileId: number;
  loaded: boolean;
  enabled: boolean;
  navigation?: ImageSwipeNavigation;
}

interface DeferredGesture {
  x: number;
  y: number;
  currentX: number;
  currentY: number;
  identifier: number | null;
  locked: boolean;
  rejected: boolean;
}

const INTERACTIVE_SELECTOR =
  ".vds-controls, .vds-slider, .vds-button, .vds-menu, button, a, input, textarea, select, [role='button'], [role='slider'], [role='menu'], [contenteditable='true']";
const DRAG_START_DISTANCE = 8;

export function useImageSwipe(options: SwipeOptions) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const leftThreshold = useReviewThreshold("left");
  const rightThreshold = useReviewThreshold("right");
  const thresholdsRef = useRef({ left: leftThreshold, right: rightThreshold });
  const reducedMotion = useReducedMotion();
  const previewScale = useMotionValue(
    reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP,
  );
  const tintOpacity = useMotionValue(0);
  const rotate = useTransform(() =>
    reducedMotion
      ? 0
      : Math.max(-1, Math.min(1, x.get() / SWIPE_CARD_ROTATION_DISTANCE)) *
        SWIPE_CARD_MAX_ROTATION,
  );
  const [session, setSession] = useState<SwipeSession | null>(null);
  const [swipedFileId, setSwipedFileId] = useState<number | null>(null);
  const sessionRef = useRef<SwipeSession | null>(null);
  const optionsRef = useRef(options);
  const animationRefs = useRef<Array<ReturnType<typeof animate>>>([]);
  const busyRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const generationRef = useRef(0);
  const deferredGestureRef = useRef<DeferredGesture | null>(null);
  const queuedGesturesRef = useRef<Array<DeferredGesture>>([]);
  const resumeGesturesRef = useRef<(() => void) | null>(null);
  const clearStartRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    optionsRef.current = options;
    thresholdsRef.current = { left: leftThreshold, right: rightThreshold };
  });

  const reset = useCallback(
    (keepGestures = false) => {
      generationRef.current++;
      for (const animation of animationRefs.current) animation.stop();
      animationRefs.current = [];
      busyRef.current = false;
      clearStartRef.current?.();
      if (!keepGestures) {
        deferredGestureRef.current = null;
        queuedGesturesRef.current = [];
      }
      sessionRef.current = null;
      x.set(0);
      y.set(0);
      previewScale.set(reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP);
      tintOpacity.set(0);
      setSession(null);
    },
    [previewScale, reducedMotion, tintOpacity, x, y],
  );

  useLayoutEffect(() => {
    const active = sessionRef.current;
    if (!active) return;
    if (active.pendingId === options.fileId && options.loaded) {
      reset(true);
      resumeGesturesRef.current?.();
    } else if (
      options.fileId !== active.sourceId &&
      options.fileId !== active.pendingId
    ) {
      reset();
    }
  }, [options.fileId, options.loaded, reset]);

  useEffect(() => {
    const viewport = options.viewport;
    if (!viewport) return;
    let start: {
      x: number;
      y: number;
      identifier: number | null;
      locked: boolean;
      rejected: boolean;
      navigation: ImageSwipeNavigation;
      session: SwipeSession;
    } | null = null;
    clearStartRef.current = () => {
      start = null;
    };

    const animateCard = (
      targetX: number,
      exiting: boolean,
      onComplete: () => void,
    ) => {
      for (const animation of animationRefs.current) animation.stop();
      const transition = {
        duration: reducedMotion
          ? 0
          : exiting
            ? SWIPE_CARD_EXIT_DURATION
            : SWIPE_CARD_RETURN_DURATION,
        ease: "easeOut" as const,
      };
      animationRefs.current = [
        animate(y, 0, transition),
        animate(
          previewScale,
          exiting || reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP,
          transition,
        ),
        animate(tintOpacity, exiting && !reducedMotion ? 1 : 0, transition),
        animate(x, targetX, { ...transition, onComplete }),
      ];
    };
    const settleBack = () => {
      busyRef.current = true;
      animateCard(0, false, () => {
        reset(true);
        resumeGesturesRef.current?.();
      });
    };

    const cancel = () => {
      deferredGestureRef.current = null;
      queuedGesturesRef.current = [];
      if (start?.locked) settleBack();
      start = null;
    };

    const begin = (
      point: { clientX: number; clientY: number },
      identifier: number | null,
      target: EventTarget | null,
    ) => {
      const current = optionsRef.current;
      if (
        !current.enabled ||
        !current.navigation ||
        start ||
        deferredGestureRef.current
      )
        return false;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR))
        return false;

      if (busyRef.current) {
        if (!sessionRef.current) return false;
        deferredGestureRef.current = {
          x: point.clientX,
          y: point.clientY,
          currentX: point.clientX,
          currentY: point.clientY,
          identifier,
          locked: false,
          rejected: false,
        };
        return true;
      }
      if (!current.loaded) return false;

      const size = viewport.getBoundingClientRect();
      if (size.width <= 0) return false;
      start = {
        x: point.clientX,
        y: point.clientY,
        identifier,
        locked: false,
        rejected: false,
        navigation: current.navigation,
        session: {
          sourceId: current.fileId,
          previous: current.navigation.previous,
          next: current.navigation.next,
          target: null,
          direction: "next",
          pendingId: null,
          width: size.width,
          height: size.height,
        },
      };
      return true;
    };

    const selectTarget = (base: SwipeSession, dx: number) => {
      const direction = dx > 0 ? "previous" : "next";
      const target = direction === "previous" ? base.previous : base.next;
      if (!sessionRef.current || sessionRef.current.direction !== direction) {
        const active: SwipeSession = { ...base, direction, target };
        sessionRef.current = active;
        setSession(active);
      }
      return target;
    };

    const update = (
      point: { clientX: number; clientY: number },
      event?: Event,
    ) => {
      if (!start || start.rejected) return;
      if (!optionsRef.current.enabled) {
        cancel();
        return;
      }
      const dx = point.clientX - start.x;
      const dy = point.clientY - start.y;
      if (!start.locked) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_DISTANCE) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          if (start.identifier === null) {
            start.rejected = true;
          } else {
            start = null;
          }
          return;
        }
        start.locked = true;
      }
      if (event?.cancelable) event.preventDefault();
      event?.stopPropagation();
      const target = selectTarget(start.session, dx);
      const elasticity = SWIPE_CARD_DRAG_ELASTIC * (target ? 1 : 0.2);
      x.set(dx * elasticity);
      y.set(dy * elasticity);
      const thresholdPercent =
        dx < 0 ? thresholdsRef.current.left : thresholdsRef.current.right;
      const threshold = (start.session.width * thresholdPercent) / 100;
      tintOpacity.set(
        !reducedMotion && target && Math.abs(dx * elasticity) >= threshold
          ? 1
          : 0,
      );
    };

    const finish = (
      point: { clientX: number; clientY: number },
      event?: Event,
    ) => {
      if (!start) return;
      const gesture = start;
      start = null;
      if (!gesture.locked) {
        if (gesture.rejected) {
          suppressClickUntilRef.current = performance.now() + 500;
        }
        return;
      }
      if (event?.cancelable) event.preventDefault();
      event?.stopPropagation();
      suppressClickUntilRef.current = performance.now() + 500;
      const dx = point.clientX - gesture.x;
      const target = selectTarget(gesture.session, dx);
      const thresholdPercent =
        dx < 0 ? thresholdsRef.current.left : thresholdsRef.current.right;
      const shouldNavigate =
        Math.abs(dx) * SWIPE_CARD_DRAG_ELASTIC >=
        (gesture.session.width * thresholdPercent) / 100;
      if (
        !shouldNavigate ||
        !optionsRef.current.enabled ||
        gesture.session.sourceId !== optionsRef.current.fileId
      ) {
        settleBack();
        return;
      }
      if (!target) {
        toast(dx > 0 ? "No previous file" : "No next file", { duration: 1500 });
        settleBack();
        return;
      }

      busyRef.current = true;
      const generation = ++generationRef.current;
      const exitDistance =
        gesture.session.width +
        gesture.session.height *
          Math.sin((SWIPE_CARD_MAX_ROTATION * Math.PI) / 180);
      animateCard(dx > 0 ? exitDistance : -exitDistance, true, () => {
        if (generation !== generationRef.current) return;
        const pending: SwipeSession = {
          ...gesture.session,
          direction: dx > 0 ? "previous" : "next",
          target,
          pendingId: target.fileId,
        };
        sessionRef.current = pending;
        setSession(pending);
        setSwipedFileId(target.fileId);
        void (async () => {
          try {
            await gesture.navigation.navigate(target.fileId);
          } catch (error) {
            if (generation !== generationRef.current) return;
            toast.error("Could not open file", {
              description:
                error instanceof Error ? error.message : String(error),
            });
            setSwipedFileId(null);
            reset();
          }
        })();
      });
    };

    const updateDeferred = (
      gesture: DeferredGesture,
      point: { clientX: number; clientY: number },
      event: Event,
    ) => {
      gesture.currentX = point.clientX;
      gesture.currentY = point.clientY;
      if (gesture.rejected) return;
      const dx = Math.abs(point.clientX - gesture.x);
      const dy = Math.abs(point.clientY - gesture.y);
      if (!gesture.locked) {
        if (Math.max(dx, dy) < DRAG_START_DISTANCE) return;
        if (dy >= dx) {
          gesture.rejected = true;
          return;
        }
        gesture.locked = true;
      }
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
    };

    const finishDeferred = (
      gesture: DeferredGesture,
      point: { clientX: number; clientY: number },
      event: Event,
    ) => {
      updateDeferred(gesture, point, event);
      deferredGestureRef.current = null;
      if (gesture.rejected && gesture.identifier === null) {
        suppressClickUntilRef.current = performance.now() + 500;
      }
      if (!gesture.locked || gesture.rejected) return;
      suppressClickUntilRef.current = performance.now() + 500;
      queuedGesturesRef.current.push(gesture);
      resumeGesturesRef.current?.();
    };

    const resumeGestures = () => {
      if (optionsRef.current.viewport !== viewport) return;
      while (
        !busyRef.current &&
        optionsRef.current.loaded &&
        optionsRef.current.enabled
      ) {
        const ended = queuedGesturesRef.current.length > 0;
        const gesture = ended
          ? queuedGesturesRef.current.shift()
          : deferredGestureRef.current;
        if (!gesture) return;
        if (!ended) deferredGestureRef.current = null;
        if (gesture.rejected) continue;
        const heldGesture = deferredGestureRef.current;
        deferredGestureRef.current = null;
        const started = begin(
          { clientX: gesture.x, clientY: gesture.y },
          gesture.identifier,
          null,
        );
        deferredGestureRef.current = heldGesture;
        if (!started) return;
        const point = { clientX: gesture.currentX, clientY: gesture.currentY };
        update(point);
        if (!ended) return;
        finish(point);
      }
    };
    resumeGesturesRef.current = resumeGestures;
    resumeGestures();

    const handleStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        cancel();
        return;
      }
      const touch = event.touches[0];
      begin(touch, touch.identifier, event.target);
    };
    const handleMove = (event: TouchEvent) => {
      const deferred = deferredGestureRef.current;
      if (deferred && deferred.identifier !== null) {
        const touch = Array.from(event.touches).find(
          (t) => t.identifier === deferred.identifier,
        );
        if (event.touches.length !== 1 || !touch) cancel();
        else updateDeferred(deferred, touch, event);
        return;
      }
      if (!start || start.identifier === null) return;
      const touch = Array.from(event.touches).find(
        (t) => t.identifier === start?.identifier,
      );
      if (event.touches.length !== 1 || !touch) {
        cancel();
        return;
      }
      update(touch, event);
    };
    const handleEnd = (event: TouchEvent) => {
      const deferred = deferredGestureRef.current;
      if (deferred && deferred.identifier !== null) {
        const touch = Array.from(event.changedTouches).find(
          (t) => t.identifier === deferred.identifier,
        );
        if (touch) finishDeferred(deferred, touch, event);
        return;
      }
      if (!start || start.identifier === null) return;
      const touch = Array.from(event.changedTouches).find(
        (t) => t.identifier === start?.identifier,
      );
      if (touch) finish(touch, event);
    };
    const handleMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      if (begin(event, null, event.target)) event.preventDefault();
    };
    const handleMouseMove = (event: MouseEvent) => {
      const deferred = deferredGestureRef.current;
      if (deferred?.identifier === null) {
        if ((event.buttons & 1) === 0) cancel();
        else updateDeferred(deferred, event, event);
        return;
      }
      if (!start || start.identifier !== null) return;
      if ((event.buttons & 1) === 0) {
        cancel();
        return;
      }
      update(event, event);
    };
    const handleMouseUp = (event: MouseEvent) => {
      if (
        event.button === 0 &&
        deferredGestureRef.current?.identifier === null
      ) {
        finishDeferred(deferredGestureRef.current, event, event);
        return;
      }
      if (event.button === 0 && start?.identifier === null) {
        finish(event, event);
      }
    };
    const handleDragStart = (event: DragEvent) => {
      if (
        start?.identifier === null ||
        deferredGestureRef.current?.identifier === null
      )
        event.preventDefault();
    };
    const handleCancel = () => cancel();
    const handleResize = () => {
      start = null;
      reset();
    };
    viewport.addEventListener("touchstart", handleStart, {
      passive: true,
      capture: true,
    });
    viewport.addEventListener("touchmove", handleMove, {
      passive: false,
      capture: true,
    });
    viewport.addEventListener("touchend", handleEnd, {
      passive: false,
      capture: true,
    });
    viewport.addEventListener("touchcancel", handleCancel, {
      passive: true,
      capture: true,
    });
    viewport.addEventListener("mousedown", handleMouseDown, true);
    viewport.addEventListener("dragstart", handleDragStart);
    viewport.addEventListener("contextmenu", handleCancel);
    window.addEventListener("mousemove", handleMouseMove, true);
    window.addEventListener("mouseup", handleMouseUp, true);
    window.addEventListener("blur", handleCancel);
    window.addEventListener("resize", handleResize);
    return () => {
      viewport.removeEventListener("touchstart", handleStart, true);
      viewport.removeEventListener("touchmove", handleMove, true);
      viewport.removeEventListener("touchend", handleEnd, true);
      viewport.removeEventListener("touchcancel", handleCancel, true);
      viewport.removeEventListener("mousedown", handleMouseDown, true);
      viewport.removeEventListener("dragstart", handleDragStart);
      viewport.removeEventListener("contextmenu", handleCancel);
      window.removeEventListener("mousemove", handleMouseMove, true);
      window.removeEventListener("mouseup", handleMouseUp, true);
      window.removeEventListener("blur", handleCancel);
      window.removeEventListener("resize", handleResize);
      resumeGesturesRef.current = null;
      clearStartRef.current = null;
      if (!sessionRef.current?.pendingId) {
        reset(
          deferredGestureRef.current !== null ||
            queuedGesturesRef.current.length > 0,
        );
      }
    };
  }, [options.viewport, previewScale, reducedMotion, reset, tintOpacity, x, y]);

  const onClickCapture = useCallback((event: React.MouseEvent) => {
    if (performance.now() < suppressClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return {
    x,
    y,
    rotate,
    tintOpacity,
    previewScale,
    session,
    skipFadeIn: swipedFileId === options.fileId,
    onClickCapture,
    cancel: reset,
  };
}
