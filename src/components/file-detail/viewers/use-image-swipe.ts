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

const INTERACTIVE_SELECTOR =
  "button, a, input, textarea, select, [role='button'], [role='slider']";
const DRAG_START_DISTANCE = 8;
const SWIPE_DISTANCE = 80;
const SWIPE_VELOCITY = 0.5;

export function useImageSwipe(options: SwipeOptions) {
  const x = useMotionValue(0);
  const width = useMotionValue(0);
  const previousX = useTransform(() => x.get() - width.get());
  const nextX = useTransform(() => x.get() + width.get());
  const reducedMotion = useReducedMotion();
  const [session, setSession] = useState<SwipeSession | null>(null);
  const [swipedFileId, setSwipedFileId] = useState<number | null>(null);
  const sessionRef = useRef<SwipeSession | null>(null);
  const optionsRef = useRef(options);
  const animationRef = useRef<ReturnType<typeof animate> | null>(null);
  const busyRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const generationRef = useRef(0);

  useLayoutEffect(() => {
    optionsRef.current = options;
  });

  const reset = useCallback(() => {
    generationRef.current++;
    animationRef.current?.stop();
    animationRef.current = null;
    busyRef.current = false;
    sessionRef.current = null;
    x.set(0);
    setSession(null);
  }, [x]);

  useLayoutEffect(() => {
    const active = sessionRef.current;
    if (!active) return;
    if (
      (active.pendingId === options.fileId && options.loaded) ||
      (options.fileId !== active.sourceId &&
        options.fileId !== active.pendingId)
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
      time: number;
      identifier: number | null;
      locked: boolean;
      rejected: boolean;
      navigation: ImageSwipeNavigation;
      session: SwipeSession;
    } | null = null;

    const settleBack = () => {
      busyRef.current = true;
      animationRef.current?.stop();
      animationRef.current = animate(x, 0, {
        duration: reducedMotion ? 0 : 0.2,
        ease: "easeOut",
        onComplete: reset,
      });
    };

    const cancel = () => {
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
        !current.loaded ||
        !current.navigation ||
        busyRef.current ||
        start
      )
        return false;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR))
        return false;

      const size = viewport.getBoundingClientRect();
      if (size.width <= 0) return false;
      width.set(size.width);
      start = {
        x: point.clientX,
        y: point.clientY,
        time: performance.now(),
        identifier,
        locked: false,
        rejected: false,
        navigation: current.navigation,
        session: {
          sourceId: current.fileId,
          previous: current.navigation.previous,
          next: current.navigation.next,
          pendingId: null,
          width: size.width,
          height: size.height,
        },
      };
      return true;
    };

    const update = (
      point: { clientX: number; clientY: number },
      event: Event,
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
        sessionRef.current = start.session;
        setSession(start.session);
      }
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      const target = dx > 0 ? start.session.previous : start.session.next;
      x.set(
        Math.max(
          -start.session.width,
          Math.min(start.session.width, dx * (target ? 1 : 0.2)),
        ),
      );
    };

    const finish = (
      point: { clientX: number; clientY: number },
      event: Event,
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
      if (event.cancelable) event.preventDefault();
      event.stopPropagation();
      suppressClickUntilRef.current = performance.now() + 500;
      const dx = point.clientX - gesture.x;
      const velocity =
        Math.abs(dx) / Math.max(performance.now() - gesture.time, 1);
      const target = dx > 0 ? gesture.session.previous : gesture.session.next;
      const shouldNavigate =
        Math.abs(dx) >= SWIPE_DISTANCE ||
        (Math.abs(dx) >= 40 && velocity >= SWIPE_VELOCITY);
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
      animationRef.current = animate(
        x,
        dx > 0 ? gesture.session.width : -gesture.session.width,
        {
          duration: reducedMotion ? 0 : 0.22,
          ease: "easeOut",
          onComplete: () => {
            if (generation !== generationRef.current) return;
            const pending = { ...gesture.session, pendingId: target.fileId };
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
          },
        },
      );
    };

    const handleStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        cancel();
        return;
      }
      const touch = event.touches[0];
      begin(touch, touch.identifier, event.target);
    };
    const handleMove = (event: TouchEvent) => {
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
      if (!start || start.identifier !== null) return;
      if ((event.buttons & 1) === 0) {
        cancel();
        return;
      }
      update(event, event);
    };
    const handleMouseUp = (event: MouseEvent) => {
      if (event.button === 0 && start?.identifier === null) {
        finish(event, event);
      }
    };
    const handleDragStart = (event: DragEvent) => {
      if (start?.identifier === null) event.preventDefault();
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
      reset();
    };
  }, [options.viewport, reducedMotion, reset, width, x]);

  const onClickCapture = useCallback((event: React.MouseEvent) => {
    if (performance.now() < suppressClickUntilRef.current) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  return {
    x,
    previousX,
    nextX,
    session,
    skipFadeIn: swipedFileId === options.fileId,
    onClickCapture,
    cancel: reset,
  };
}
