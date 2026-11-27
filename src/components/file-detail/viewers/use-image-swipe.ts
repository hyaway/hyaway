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
  cubicBezier,
  motionValue,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { toast } from "sonner";
import {
  MEDIA_SWIPE_BOUNDARY_MAX_PULL,
  MEDIA_SWIPE_INTENT_START,
  MEDIA_SWIPE_MAX_ROTATION,
  MEDIA_SWIPE_PIVOT_HEIGHT,
  SWIPE_CARD_DRAG_ELASTIC,
  SWIPE_CARD_GROWTH_EASING,
  SWIPE_CARD_RETURN_DURATION,
  SWIPE_CARD_STACK_SCALE_STEP,
} from "@/lib/swipe-card-constants";
import { useReviewThreshold } from "@/stores/review-settings-store";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

export interface ImageSwipeTarget {
  fileId: number;
  metadata?: FileMetadata;
}

type Direction = "previous" | "next";

export interface ImageSwipeNavigation {
  previous: ImageSwipeTarget | null;
  next: ImageSwipeTarget | null;
  getAdjacent?: (
    fileId: number,
    direction: Direction,
  ) => ImageSwipeTarget | null;
  navigate: (fileId: number) => Promise<void>;
}

interface SwipeSession {
  sourceId: number;
  previous: ImageSwipeTarget | null;
  next: ImageSwipeTarget | null;
  target: ImageSwipeTarget | null;
  direction: Direction;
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

interface SwipeGesture {
  x: number;
  y: number;
  identifier: number | null;
  trackButtons: boolean;
  locked: boolean;
  rejected: boolean;
  navigation: ImageSwipeNavigation;
  session: SwipeSession;
}

interface MediaSwipeEntry {
  scale: number;
  startTime: number;
}

function createPose(key: number, entry: MediaSwipeEntry | null = null) {
  return {
    key,
    entry,
    x: motionValue(0),
    y: motionValue(0),
    rotate: motionValue(0),
    tintOpacity: motionValue(0),
  };
}

export interface MediaSwipeExit {
  pose: ReturnType<typeof createPose>;
  fileId: number;
  targetX: number;
  targetY: number;
  targetRotate: number;
  startTime: number;
}

function getExitDistance(width: number, height: number) {
  return width + height * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
}

function getRotation(x: number, distance: number) {
  return Math.max(-1, Math.min(1, x / distance)) * MEDIA_SWIPE_MAX_ROTATION;
}

function getArcY(rotation: number, height: number) {
  return (
    height *
    MEDIA_SWIPE_PIVOT_HEIGHT *
    (1 - Math.cos((rotation * Math.PI) / 180))
  );
}

const INTERACTIVE_SELECTOR =
  ".video-controls, .audio-controls, .media-time-slider, .media-volume-slider, button, a, input, textarea, select, [role='button'], [role='slider'], [role='menu'], [contenteditable='true']";
const DRAG_START_DISTANCE = 8;
const growthEase = cubicBezier(...SWIPE_CARD_GROWTH_EASING);

export function useImageSwipe(options: SwipeOptions) {
  const [pose, setPose] = useState(() => createPose(0));
  const poseRef = useRef(pose);
  const [exits, setExits] = useState<Array<MediaSwipeExit>>([]);
  const leftThreshold = useReviewThreshold("left") * 0.8;
  const rightThreshold = useReviewThreshold("right") * 0.8;
  const thresholdsRef = useRef({ left: leftThreshold, right: rightThreshold });
  const reducedMotion = useReducedMotion();
  const previewScale = useMotionValue(
    reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP,
  );
  const [session, setSession] = useState<SwipeSession | null>(null);
  const [activeTarget, setActiveTarget] = useState<ImageSwipeTarget | null>(
    null,
  );
  const [activeHeight, setActiveHeight] = useState<number | undefined>();
  const sessionRef = useRef<SwipeSession | null>(null);
  const activeFileRef = useRef(options.fileId);
  const expectedFilesRef = useRef(new Set<number>());
  const optionsRef = useRef(options);
  const animationRefs = useRef<Array<ReturnType<typeof animate>>>([]);
  const navigationFrameRef = useRef<number | null>(null);
  const navigationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClickUntilRef = useRef(0);
  const generationRef = useRef(0);
  const clearStartRef = useRef<(() => void) | null>(null);
  const gestureRef = useRef<SwipeGesture | null>(null);

  useLayoutEffect(() => {
    optionsRef.current = options;
    thresholdsRef.current = { left: leftThreshold, right: rightThreshold };
  });

  const resetDrag = useCallback(() => {
    clearStartRef.current?.();
    for (const animation of animationRefs.current) animation.stop();
    animationRefs.current = [];
    sessionRef.current = null;
    const current = poseRef.current;
    current.x.set(0);
    current.y.set(0);
    current.rotate.set(0);
    previewScale.set(reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP);
    current.tintOpacity.set(0);
    setSession(null);
  }, [previewScale, reducedMotion]);

  const cancel = useCallback(() => {
    generationRef.current++;
    if (navigationFrameRef.current !== null)
      cancelAnimationFrame(navigationFrameRef.current);
    if (navigationTimerRef.current !== null)
      clearTimeout(navigationTimerRef.current);
    navigationFrameRef.current = null;
    navigationTimerRef.current = null;
    resetDrag();
    setExits([]);
    const current = { ...poseRef.current, entry: null };
    poseRef.current = current;
    setPose(current);
    expectedFilesRef.current.clear();
    activeFileRef.current = optionsRef.current.fileId;
    setActiveTarget(null);
    setActiveHeight(undefined);
  }, [resetDrag]);
  const removeExit = useCallback((key: number) => {
    setExits((current) =>
      current.some((exit) => exit.pose.key === key)
        ? current.filter((exit) => exit.pose.key !== key)
        : current,
    );
  }, []);
  const isActiveCard = useCallback(
    (key: number) => poseRef.current.key === key,
    [],
  );

  useLayoutEffect(() => {
    if (options.fileId === activeFileRef.current) {
      if (options.loaded) expectedFilesRef.current.clear();
      return;
    }
    if (!expectedFilesRef.current.has(options.fileId)) cancel();
  }, [options.fileId, options.loaded, cancel]);

  useEffect(() => () => cancel(), [cancel]);

  useEffect(() => {
    const viewport = options.viewport;
    if (!viewport) return;
    let start = gestureRef.current;
    clearStartRef.current = () => {
      start = null;
      gestureRef.current = null;
    };

    const settleBack = () => {
      for (const animation of animationRefs.current) animation.stop();
      const transition = {
        duration: reducedMotion ? 0 : SWIPE_CARD_RETURN_DURATION,
        ease: "easeOut" as const,
      };
      animationRefs.current = [
        animate(poseRef.current.y, 0, transition),
        animate(poseRef.current.rotate, 0, transition),
        animate(
          previewScale,
          reducedMotion ? 1 : 1 - SWIPE_CARD_STACK_SCALE_STEP,
          transition,
        ),
        animate(poseRef.current.tintOpacity, 0, transition),
        animate(poseRef.current.x, 0, { ...transition, onComplete: resetDrag }),
      ];
    };
    const cancelGesture = () => {
      if (start?.locked) settleBack();
      start = null;
    };

    const begin = (
      point: { clientX: number; clientY: number },
      identifier: number | null,
      target: EventTarget | null,
      trackButtons = false,
    ) => {
      const current = optionsRef.current;
      if (!current.enabled || !current.navigation || start) return false;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR))
        return false;
      if (
        !current.loaded &&
        activeFileRef.current === current.fileId &&
        !expectedFilesRef.current.size
      )
        return false;
      const size = viewport.getBoundingClientRect();
      if (size.width <= 0) return false;
      resetDrag();
      const sourceId = activeFileRef.current;
      const adjacent = (direction: Direction) =>
        current.navigation?.getAdjacent
          ? current.navigation.getAdjacent(sourceId, direction)
          : sourceId === current.fileId
            ? (current.navigation?.[direction] ?? null)
            : null;
      start = {
        x: point.clientX,
        y: point.clientY,
        identifier,
        trackButtons,
        locked: false,
        rejected: false,
        navigation: current.navigation,
        session: {
          sourceId,
          previous: adjacent("previous"),
          next: adjacent("next"),
          target: null,
          direction: "next",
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
      event: Event,
    ) => {
      if (!start || start.rejected) return;
      if (!optionsRef.current.enabled) {
        cancelGesture();
        return;
      }
      const dx = point.clientX - start.x;
      const dy = point.clientY - start.y;
      if (!start.locked) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_DISTANCE) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          if (start.identifier === null) start.rejected = true;
          else start = null;
          return;
        }
        start.locked = true;
      }
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      const target = selectTarget(start.session, dx);
      const boundaryElasticity = target ? 1 : 0.2;
      const elasticity = SWIPE_CARD_DRAG_ELASTIC * boundaryElasticity;
      const pullX = dx * elasticity;
      const distance = getExitDistance(
        start.session.width,
        start.session.height,
      );
      // Lower-pivot arc, with horizontal pivot travel compensated to keep tracking the pointer.
      const pullY = reducedMotion
        ? 0
        : getArcY(getRotation(pullX, distance), start.session.height);
      const resistance = target
        ? 1
        : MEDIA_SWIPE_BOUNDARY_MAX_PULL /
          (MEDIA_SWIPE_BOUNDARY_MAX_PULL + Math.hypot(pullX, pullY));
      const visualX = pullX * resistance;
      const currentPose = poseRef.current;
      currentPose.x.set(visualX);
      currentPose.y.set(pullY * resistance);
      currentPose.rotate.set(
        reducedMotion ? 0 : getRotation(visualX, distance),
      );
      const thresholdPercent =
        dx < 0 ? thresholdsRef.current.left : thresholdsRef.current.right;
      const threshold = (start.session.width * thresholdPercent) / 100;
      const intentStart = threshold * MEDIA_SWIPE_INTENT_START;
      const intentRange = threshold - intentStart;
      const intent =
        Math.abs(visualX) <= intentStart
          ? 0
          : intentRange <= 0
            ? 1
            : Math.min(1, (Math.abs(visualX) - intentStart) / intentRange);
      const progress = target ? Math.min(1, Math.abs(visualX) / distance) : 0;
      previewScale.set(
        reducedMotion
          ? 1
          : 1 -
              SWIPE_CARD_STACK_SCALE_STEP +
              SWIPE_CARD_STACK_SCALE_STEP * growthEase(progress),
      );
      currentPose.tintOpacity.set(!reducedMotion && target ? intent : 0);
    };
    const finish = (
      point: { clientX: number; clientY: number },
      event: Event,
    ) => {
      if (!start) return;
      const gesture = start;
      start = null;
      if (!gesture.locked) {
        if (gesture.rejected)
          suppressClickUntilRef.current = performance.now() + 500;
        return;
      }
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      suppressClickUntilRef.current = performance.now() + 500;
      const dx = point.clientX - gesture.x;
      const target = selectTarget(gesture.session, dx);
      const thresholdPercent =
        dx < 0 ? thresholdsRef.current.left : thresholdsRef.current.right;
      if (
        Math.abs(dx) * SWIPE_CARD_DRAG_ELASTIC <
          (gesture.session.width * thresholdPercent) / 100 ||
        !optionsRef.current.enabled ||
        gesture.session.sourceId !== activeFileRef.current
      ) {
        settleBack();
        return;
      }
      if (!target) {
        settleBack();
        return;
      }
      const generation = ++generationRef.current;
      const startTime = performance.now();
      const entry = reducedMotion
        ? null
        : { scale: previewScale.get(), startTime };
      for (const animation of animationRefs.current) animation.stop();
      animationRefs.current = [];
      if (!reducedMotion) {
        const distance = getExitDistance(
          gesture.session.width,
          gesture.session.height,
        );
        const targetRotate = (dx > 0 ? 1 : -1) * MEDIA_SWIPE_MAX_ROTATION;
        const exit: MediaSwipeExit = {
          pose: poseRef.current,
          fileId: gesture.session.sourceId,
          targetX: dx > 0 ? distance : -distance,
          targetY: getArcY(targetRotate, gesture.session.height),
          targetRotate,
          startTime,
        };
        setExits((current) => [...current, exit]);
      }
      expectedFilesRef.current.add(optionsRef.current.fileId);
      expectedFilesRef.current.add(target.fileId);
      activeFileRef.current = target.fileId;
      const nextPose = createPose(poseRef.current.key + 1, entry);
      poseRef.current = nextPose;
      setPose(nextPose);
      resetDrag();
      setActiveTarget(target);
      setActiveHeight(gesture.session.height);
      if (navigationFrameRef.current !== null)
        cancelAnimationFrame(navigationFrameRef.current);
      if (navigationTimerRef.current !== null)
        clearTimeout(navigationTimerRef.current);
      // Paint the interactive image and start the compositor exit before route work.
      navigationFrameRef.current = requestAnimationFrame(() => {
        navigationFrameRef.current = null;
        navigationTimerRef.current = setTimeout(() => {
          navigationTimerRef.current = null;
          void (async () => {
            try {
              await gesture.navigation.navigate(target.fileId);
            } catch (error) {
              if (generation !== generationRef.current) return;
              toast.error("Could not open file", {
                description:
                  error instanceof Error ? error.message : String(error),
              });
              cancel();
            }
          })();
        }, 0);
      });
    };

    const handleStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        cancelGesture();
        return;
      }
      suppressClickUntilRef.current = 0;
      const touch = event.touches[0];
      begin(touch, touch.identifier, event.target);
    };
    const handleMove = (event: TouchEvent) => {
      if (!start || start.identifier === null) return;
      const touch = Array.from(event.touches).find(
        (t) => t.identifier === start?.identifier,
      );
      if (event.touches.length !== 1 || !touch) cancelGesture();
      else update(touch, event);
    };
    const handleEnd = (event: TouchEvent) => {
      if (!start || start.identifier === null) return;
      const touch = Array.from(event.changedTouches).find(
        (t) => t.identifier === start?.identifier,
      );
      if (touch) finish(touch, event);
    };
    const handleMouseDown = (event: MouseEvent) => {
      if (event.button === 0) suppressClickUntilRef.current = 0;
      if (
        event.button === 0 &&
        begin(event, null, event.target, (event.buttons & 1) !== 0)
      )
        event.preventDefault();
    };
    const handleMouseMove = (event: MouseEvent) => {
      if (!start || start.identifier !== null) return;
      if (start.trackButtons && (event.buttons & 1) === 0) cancelGesture();
      else update(event, event);
    };
    const handleMouseUp = (event: MouseEvent) => {
      if (event.button === 0 && start?.identifier === null)
        finish(event, event);
    };
    const handleDragStart = (event: DragEvent) => {
      if (start?.identifier === null) event.preventDefault();
    };
    const handleCancel = () => cancelGesture();
    const handleResize = () => cancel();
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
      gestureRef.current = start;
      clearStartRef.current = null;
    };
  }, [options.viewport, cancel, reducedMotion, previewScale, resetDrag]);

  const onClickCapture = useCallback((event: React.MouseEvent) => {
    if (performance.now() < suppressClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return {
    ...pose,
    exits,
    removeExit,
    isActiveCard,
    previewScale,
    session,
    activeTarget,
    activeHeight,
    onClickCapture,
    cancel,
  };
}
