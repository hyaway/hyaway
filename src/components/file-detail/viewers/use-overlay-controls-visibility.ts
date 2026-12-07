// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import type { FocusEvent, PointerEvent, RefObject } from "react";

export const OVERLAY_CONTROLS_MOUSE_IDLE_MS = 2000;
export const OVERLAY_CONTROLS_TOUCH_IDLE_MS = 4000;
export const OVERLAY_CONTROLS_TOUCH_DOUBLE_TAP_WINDOW_MS = 200;
export const OVERLAY_CONTROLS_ZOOM_SETTLE_MS = 350;

interface UseOverlayControlsVisibilityOptions {
  isActive: boolean;
  isGestureActive?: boolean;
  controlsRef: RefObject<HTMLDivElement | null>;
}

export function useOverlayControlsVisibility({
  isActive,
  isGestureActive = false,
  controlsRef,
}: UseOverlayControlsVisibilityOptions) {
  const [isVisible, setIsVisible] = useState(true);

  const isVisibleRef = useRef(true);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchWakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoveredRef = useRef(false);
  const isFocusedRef = useRef(false);
  const lastPointerTypeRef = useRef<string>("mouse");
  const wasGestureRef = useRef(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearTouchWakeTimer = useCallback(() => {
    if (touchWakeTimerRef.current !== null) {
      clearTimeout(touchWakeTimerRef.current);
      touchWakeTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isGestureActive) {
      wasGestureRef.current = true;
    }
  }, [isGestureActive]);

  const clearIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  }, []);

  const isLocked = useCallback(() => {
    return (
      isHoveredRef.current ||
      isFocusedRef.current ||
      Boolean(controlsRef.current?.querySelector('[aria-expanded="true"]'))
    );
  }, [controlsRef]);

  const setVisible = useCallback((next: boolean) => {
    isVisibleRef.current = next;
    setIsVisible(next);
  }, []);

  const hide = useCallback(() => {
    clearIdleTimer();
    setVisible(false);
  }, [clearIdleTimer, setVisible]);

  const scheduleIdle = useCallback(
    (delayMs: number) => {
      clearIdleTimer();
      if (isLocked()) return;
      idleTimerRef.current = setTimeout(() => {
        idleTimerRef.current = null;
        if (isLocked()) return;
        setVisible(false);
      }, delayMs);
    },
    [clearIdleTimer, isLocked, setVisible],
  );

  const show = useCallback(
    (delayMs: number) => {
      if (!isVisibleRef.current) {
        setVisible(true);
      }
      scheduleIdle(delayMs);
    },
    [scheduleIdle, setVisible],
  );

  useEffect(() => {
    if (!isActive) {
      clearIdleTimer();
      clearTouchWakeTimer();
      isHoveredRef.current = false;
      isFocusedRef.current = false;
      setVisible(true);
      return;
    }

    setVisible(true);
    scheduleIdle(
      lastPointerTypeRef.current === "touch"
        ? OVERLAY_CONTROLS_TOUCH_IDLE_MS
        : OVERLAY_CONTROLS_MOUSE_IDLE_MS,
    );

    return () => {
      clearIdleTimer();
      clearTouchWakeTimer();
    };
  }, [isActive, clearIdleTimer, clearTouchWakeTimer, scheduleIdle, setVisible]);

  const onViewportPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      lastPointerTypeRef.current = event.pointerType;
      wasGestureRef.current = false;
      touchStartRef.current =
        event.pointerType === "touch"
          ? { x: event.clientX, y: event.clientY }
          : null;
    },
    [],
  );

  const onViewportPointerEnter = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!isActive || event.pointerType === "touch" || isGestureActive) return;
      lastPointerTypeRef.current = event.pointerType;
      show(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    },
    [isActive, isGestureActive, show],
  );

  const onViewportPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!isActive || event.pointerType === "touch" || isGestureActive) return;
      lastPointerTypeRef.current = event.pointerType;
      show(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
    },
    [isActive, isGestureActive, show],
  );

  const onViewportPointerLeave = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!isActive || event.pointerType === "touch" || isLocked()) return;
      hide();
    },
    [hide, isActive, isLocked],
  );

  const onViewportPointerUp = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (
        !isActive ||
        event.pointerType !== "touch" ||
        isGestureActive ||
        wasGestureRef.current
      ) {
        touchStartRef.current = null;
        clearTouchWakeTimer();
        return;
      }
      const start = touchStartRef.current;
      touchStartRef.current = null;
      if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10
      ) {
        clearTouchWakeTimer();
        return;
      }
      if (isVisibleRef.current) {
        show(OVERLAY_CONTROLS_TOUCH_IDLE_MS);
        return;
      }
      if (touchWakeTimerRef.current !== null) {
        // Second tap (double-tap zoom): wait for the zoom animation to finish before showing.
        clearTouchWakeTimer();
        touchWakeTimerRef.current = setTimeout(() => {
          touchWakeTimerRef.current = null;
          show(OVERLAY_CONTROLS_TOUCH_IDLE_MS);
        }, OVERLAY_CONTROLS_ZOOM_SETTLE_MS);
        return;
      }
      touchWakeTimerRef.current = setTimeout(() => {
        touchWakeTimerRef.current = null;
        show(OVERLAY_CONTROLS_TOUCH_IDLE_MS);
      }, OVERLAY_CONTROLS_TOUCH_DOUBLE_TAP_WINDOW_MS);
    },
    [clearTouchWakeTimer, isActive, isGestureActive, show],
  );

  const onControlsPointerEnter = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!isActive || event.pointerType === "touch") return;
      isHoveredRef.current = true;
      clearIdleTimer();
      if (!isVisibleRef.current) {
        setVisible(true);
      }
    },
    [clearIdleTimer, isActive, setVisible],
  );

  const onControlsPointerLeave = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (!isActive || event.pointerType === "touch") return;
      isHoveredRef.current = false;
      if (isVisibleRef.current) {
        scheduleIdle(OVERLAY_CONTROLS_MOUSE_IDLE_MS);
      }
    },
    [isActive, scheduleIdle],
  );

  const onControlsFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (
        !isActive ||
        (event.target instanceof HTMLElement &&
          !event.target.matches(":focus-visible"))
      ) {
        return;
      }
      isFocusedRef.current = true;
      clearIdleTimer();
      if (!isVisibleRef.current) {
        setVisible(true);
      }
    },
    [clearIdleTimer, isActive, setVisible],
  );

  const onControlsBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (
        event.relatedTarget instanceof Node &&
        event.currentTarget.contains(event.relatedTarget)
      ) {
        return;
      }
      isFocusedRef.current = false;
      if (isActive && isVisibleRef.current) {
        scheduleIdle(
          lastPointerTypeRef.current === "touch"
            ? OVERLAY_CONTROLS_TOUCH_IDLE_MS
            : OVERLAY_CONTROLS_MOUSE_IDLE_MS,
        );
      }
    },
    [isActive, scheduleIdle],
  );

  return {
    isVisible,
    viewportProps: {
      onPointerDown: onViewportPointerDown,
      onPointerEnter: onViewportPointerEnter,
      onPointerMove: onViewportPointerMove,
      onPointerUp: onViewportPointerUp,
      onPointerLeave: onViewportPointerLeave,
    },
    controlsProps: {
      onPointerEnter: onControlsPointerEnter,
      onPointerLeave: onControlsPointerLeave,
      onFocus: onControlsFocus,
      onBlur: onControlsBlur,
    },
  };
}
