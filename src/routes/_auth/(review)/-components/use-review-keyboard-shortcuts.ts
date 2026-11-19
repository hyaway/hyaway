// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { useReviewShortcutsEnabled } from "@/stores/review-settings-store";
import {
  isInOpenOverlay,
  isTextInputTarget,
  shouldIgnoreKeyboardEvent,
} from "@/lib/keyboard-utils";
import type { SwipeDirection } from "./review-swipe-card";

// Review actions retain a more conservative repeat cadence than viewer browsing.
const HELD_REPEAT_INTERVAL_MS = 70;

/**
 * Registers keyboard shortcuts for review swipe actions.
 * Separate presses retain their order; held repeats never accumulate.
 */
export function useReviewKeyboardShortcuts(
  onSwipe: (direction: SwipeDirection) => boolean,
  onUndo: () => boolean,
  onToggleImmersive: () => void,
  selectionKey: string,
  active = true,
) {
  const shortcutsEnabled = useReviewShortcutsEnabled() && active;
  const queue = useRef<
    Array<{ action: SwipeDirection | "undo"; key: string; repeat: boolean }>
  >([]);
  const frame = useRef<number | null>(null);
  const waitingSelection = useRef<string | null>(null);
  const currentSelection = useRef(selectionKey);
  const lastActionTime = useRef(-Infinity);

  const dispatch = useEffectEvent((action: SwipeDirection | "undo") => {
    return action === "undo" ? onUndo() : onSwipe(action);
  });
  const onImmersiveKey = useEffectEvent(() => {
    onToggleImmersive();
  });
  const schedule = (immediate = false) => {
    if (
      frame.current !== null ||
      waitingSelection.current !== null ||
      queue.current.length === 0
    )
      return;
    const runNext = () => {
      frame.current = null;
      if (
        document.visibilityState === "hidden" ||
        !shortcutsEnabled ||
        isTextInputTarget(document.activeElement) ||
        isInOpenOverlay(document.activeElement)
      ) {
        queue.current = [];
        return;
      }
      const next = queue.current.shift();
      if (!next) return;
      // Even an immediate action must commit its selection before another runs.
      waitingSelection.current = currentSelection.current;
      lastActionTime.current = performance.now();
      if (!dispatch(next.action)) waitingSelection.current = null;
      schedule();
    };
    if (immediate) {
      runNext();
    } else {
      frame.current = requestAnimationFrame(runNext);
    }
  };
  const scheduleAfterCommit = useEffectEvent(schedule);
  useLayoutEffect(() => {
    currentSelection.current = selectionKey;
    if (
      waitingSelection.current !== null &&
      waitingSelection.current !== selectionKey
    )
      waitingSelection.current = null;
  }, [selectionKey]);
  useEffect(() => {
    if (shortcutsEnabled) scheduleAfterCommit();
  }, [selectionKey, shortcutsEnabled]);

  useEffect(() => {
    if (!shortcutsEnabled) return;
    const clear = () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      queue.current = [];
      waitingSelection.current = null;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const ctrlUndo =
        e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === "z";
      if (ctrlUndo) {
        if (
          e.defaultPrevented ||
          isTextInputTarget(e.target) ||
          isInOpenOverlay(e.target)
        )
          return;
      } else if (shouldIgnoreKeyboardEvent(e, { checkOverlays: true })) {
        return;
      }
      let action: SwipeDirection | "undo";
      switch (e.key) {
        case "ArrowLeft":
        case "h":
        case "H":
          action = "left";
          break;
        case "ArrowRight":
        case "l":
        case "L":
          action = "right";
          break;
        case "ArrowUp":
        case "k":
        case "K":
          action = "up";
          break;
        case "ArrowDown":
        case "j":
        case "J":
          action = "down";
          break;
        case "z":
        case "Z":
        case "Backspace":
          action = "undo";
          break;
        case "t":
        case "T":
          e.preventDefault();
          if (!e.repeat) onImmersiveKey();
          return;
        default:
          return;
      }
      e.preventDefault();
      if (
        e.repeat &&
        (performance.now() - lastActionTime.current < HELD_REPEAT_INTERVAL_MS ||
          queue.current.length > 0 ||
          waitingSelection.current !== null)
      )
        return;
      // Only an idle separate press skips the frame wait; never overtake queued work.
      const runImmediately =
        !e.repeat &&
        frame.current === null &&
        waitingSelection.current === null &&
        queue.current.length === 0;
      queue.current.push({
        action,
        key: e.code || e.key.toLowerCase(),
        repeat: e.repeat,
      });
      scheduleAfterCommit(runImmediately);
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.code || event.key.toLowerCase();
      queue.current = queue.current.filter(
        (item) => !item.repeat || item.key !== key,
      );
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") clear();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clear();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [shortcutsEnabled]);
}
