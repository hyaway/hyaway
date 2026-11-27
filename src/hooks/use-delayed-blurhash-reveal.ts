// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useLayoutEffect, useState } from "react";
import type { CSSProperties } from "react";

export const BLURHASH_REVEAL_DELAY_MS = 150;
export const BLURHASH_REVEAL_FADE_MS = 450;

const BLURHASH_PULSE_DURATION_MS = 2000;

interface TimelineEntry {
  startedAt: number;
  revealedAt: number | null;
  count: number;
}

const activeTimelines = new Map<string, TimelineEntry>();

interface RevealState {
  key: string;
  visible: boolean;
  fading: boolean;
  fadeOffsetMs: number;
  pulseOffsetMs: number;
}

export interface DelayedBlurhashRevealOptions {
  /** Shared timeline key so preview-to-active handoffs keep the same reveal progress. */
  timelineKey: string;
  /** Whether the blurhash placeholder is currently needed. */
  active: boolean;
  /** Show immediately without delay or fade (e.g. error fallback). */
  immediate?: boolean;
  /** Whether the blurhash should gently pulse while loading. */
  pulse?: boolean;
  /** Delay before mounting and decoding the blurhash (default: 150ms). */
  delayMs?: number;
  /** Opacity fade-in duration once revealed (default: 450ms). */
  fadeMs?: number;
}

export interface DelayedBlurhashReveal {
  visible: boolean;
  fading: boolean;
  className: string | undefined;
  style: CSSProperties | undefined;
}

const HIDDEN_REVEAL: DelayedBlurhashReveal = {
  visible: false,
  fading: false,
  className: undefined,
  style: undefined,
};

function computeRevealState(
  key: string,
  entry: TimelineEntry,
  now: number,
  delayMs: number,
  fadeMs: number,
): RevealState {
  if (entry.revealedAt === null) {
    const elapsed = Math.max(0, now - entry.startedAt);
    if (elapsed < delayMs) {
      return {
        key,
        visible: false,
        fading: false,
        fadeOffsetMs: 0,
        pulseOffsetMs: 0,
      };
    }
    entry.revealedAt = entry.startedAt + delayMs;
  }
  const fadeOffsetMs = Math.max(0, now - entry.revealedAt);
  return {
    key,
    visible: true,
    fading: fadeMs > 0 && fadeOffsetMs < fadeMs,
    fadeOffsetMs,
    pulseOffsetMs: fadeOffsetMs,
  };
}

function sameRevealState(a: RevealState, b: RevealState): boolean {
  return (
    a.key === b.key &&
    a.visible === b.visible &&
    a.fading === b.fading &&
    a.fadeOffsetMs === b.fadeOffsetMs &&
    a.pulseOffsetMs === b.pulseOffsetMs
  );
}

/**
 * Delays mounting a viewer blurhash so fast/cached loads show the image directly
 * without flashing a blurhash, then fades it in gently on slower loads.
 *
 * Uses a ref-counted timeline keyed by `timelineKey` so preview -> active card
 * handoffs in the same commit inherit the exact elapsed delay/fade/pulse phase.
 */
export function useDelayedBlurhashReveal({
  timelineKey,
  active,
  immediate = false,
  pulse = true,
  delayMs = BLURHASH_REVEAL_DELAY_MS,
  fadeMs = BLURHASH_REVEAL_FADE_MS,
}: DelayedBlurhashRevealOptions): DelayedBlurhashReveal {
  const [reveal, setReveal] = useState<RevealState>({
    key: timelineKey,
    visible: false,
    fading: false,
    fadeOffsetMs: 0,
    pulseOffsetMs: 0,
  });

  useLayoutEffect(() => {
    if (!active || immediate) return;

    const now = Date.now();
    let entry = activeTimelines.get(timelineKey);
    if (!entry) {
      entry = { startedAt: now, revealedAt: null, count: 0 };
      activeTimelines.set(timelineKey, entry);
    }
    entry.count += 1;
    const currentEntry = entry;

    const initial = computeRevealState(
      timelineKey,
      currentEntry,
      now,
      delayMs,
      fadeMs,
    );
    setReveal((current) =>
      sameRevealState(current, initial) ? current : initial,
    );

    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    if (!initial.visible) {
      const remainingDelay = Math.max(
        0,
        delayMs - (now - currentEntry.startedAt),
      );
      revealTimer = setTimeout(() => {
        const revealedNow = Date.now();
        if (currentEntry.revealedAt === null) {
          currentEntry.revealedAt = revealedNow;
        }
        const next = computeRevealState(
          timelineKey,
          currentEntry,
          revealedNow,
          delayMs,
          fadeMs,
        );
        setReveal((current) =>
          sameRevealState(current, next) ? current : next,
        );
      }, remainingDelay);
    }

    return () => {
      if (revealTimer !== undefined) clearTimeout(revealTimer);
      currentEntry.count -= 1;
      if (currentEntry.count <= 0) {
        queueMicrotask(() => {
          const latest = activeTimelines.get(timelineKey);
          if (latest === currentEntry && latest.count <= 0) {
            activeTimelines.delete(timelineKey);
          }
        });
      }
    };
  }, [timelineKey, active, immediate, delayMs, fadeMs]);

  if (!active) return HIDDEN_REVEAL;

  if (immediate) {
    return {
      visible: true,
      fading: false,
      className: pulse ? "motion-safe:animate-blurhash-pulse" : undefined,
      style: undefined,
    };
  }

  if (reveal.key !== timelineKey || !reveal.visible) {
    return HIDDEN_REVEAL;
  }

  const pulseOffset = reveal.pulseOffsetMs % BLURHASH_PULSE_DURATION_MS;

  if (reveal.fading) {
    const style: Record<string, string> = {
      "--blurhash-reveal-duration": `${fadeMs}ms`,
    };
    if (reveal.fadeOffsetMs > 0) {
      style["--blurhash-reveal-delay"] = `-${reveal.fadeOffsetMs}ms`;
    }
    if (pulse && pulseOffset > 0) {
      style["--blurhash-pulse-delay"] = `-${pulseOffset}ms`;
    }
    return {
      visible: true,
      fading: true,
      className: pulse
        ? "motion-safe:animate-blurhash-reveal-pulse"
        : "motion-safe:animate-blurhash-reveal",
      style: style,
    };
  }

  return {
    visible: true,
    fading: false,
    className: pulse ? "motion-safe:animate-blurhash-pulse" : undefined,
    style:
      pulse && pulseOffset > 0
        ? ({ "--blurhash-pulse-delay": `-${pulseOffset}ms` })
        : undefined,
  };
}
