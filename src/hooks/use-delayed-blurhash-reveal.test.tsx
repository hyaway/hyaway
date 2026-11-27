// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  BLURHASH_REVEAL_DELAY_MS,
  BLURHASH_REVEAL_FADE_MS,
  useDelayedBlurhashReveal,
} from "./use-delayed-blurhash-reveal";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("delays blurhash reveal and fades in with pulse after the delay", () => {
  const { result } = renderHook(() =>
    useDelayedBlurhashReveal({
      timelineKey: "file-image:1:/a.png",
      active: true,
    }),
  );

  expect(result.current.visible).toBe(false);
  expect(result.current.fading).toBe(false);

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS - 1));
  expect(result.current.visible).toBe(false);

  act(() => vi.advanceTimersByTime(1));
  expect(result.current.visible).toBe(true);
  expect(result.current.fading).toBe(true);
  expect(result.current.className).toBe(
    "motion-safe:animate-blurhash-reveal-pulse",
  );
  expect(result.current.style).toEqual({
    "--blurhash-reveal-duration": `${BLURHASH_REVEAL_FADE_MS}ms`,
  });
});

test("never reveals when deactivated before the delay completes", () => {
  const { result, rerender } = renderHook(
    ({ active }) =>
      useDelayedBlurhashReveal({
        timelineKey: "file-image:2:/fast.png",
        active,
      }),
    { initialProps: { active: true } },
  );

  act(() => vi.advanceTimersByTime(50));
  expect(result.current.visible).toBe(false);

  rerender({ active: false });
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS * 2));
  expect(result.current.visible).toBe(false);
});

test("reveals immediately without fade or pulse when immediate is true", () => {
  const { result } = renderHook(() =>
    useDelayedBlurhashReveal({
      timelineKey: "file-image:3:/error.png",
      active: true,
      immediate: true,
      pulse: false,
    }),
  );

  expect(result.current.visible).toBe(true);
  expect(result.current.fading).toBe(false);
  expect(result.current.className).toBeUndefined();
  expect(result.current.style).toBeUndefined();
});

test("continues remaining delay seamlessly across a same-commit handoff", () => {
  function Probe({ slot }: { slot: "neighbor" | "active" }) {
    const reveal = useDelayedBlurhashReveal({
      timelineKey: "file-image:4:/handoff-delay.png",
      active: true,
    });
    return (
      <div
        data-slot={slot}
        data-visible={reveal.visible}
        data-class={reveal.className ?? ""}
      />
    );
  }

  const { container, rerender } = render(<Probe key="n" slot="neighbor" />);
  act(() => vi.advanceTimersByTime(80));
  expect(
    container
      .querySelector("[data-slot='neighbor']")
      ?.getAttribute("data-visible"),
  ).toBe("false");

  // Same-commit unmount of neighbor + mount of active
  rerender(<Probe key="a" slot="active" />);
  expect(
    container
      .querySelector("[data-slot='active']")
      ?.getAttribute("data-visible"),
  ).toBe("false");

  // Only the remaining 70ms is needed, not a fresh 150ms delay
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS - 80));
  expect(
    container
      .querySelector("[data-slot='active']")
      ?.getAttribute("data-visible"),
  ).toBe("true");
  expect(
    container.querySelector("[data-slot='active']")?.getAttribute("data-class"),
  ).toBe("motion-safe:animate-blurhash-reveal-pulse");
});

test("preserves exact mid-fade and pulse offsets across a same-commit handoff", () => {
  function Probe({ slot }: { slot: "neighbor" | "active" }) {
    const reveal = useDelayedBlurhashReveal({
      timelineKey: "file-image:5:/handoff-midfade.png",
      active: true,
    });
    return (
      <div
        data-slot={slot}
        data-visible={reveal.visible}
        data-fading={reveal.fading}
        data-class={reveal.className ?? ""}
        style={reveal.style}
      />
    );
  }

  const { container, rerender } = render(<Probe key="n" slot="neighbor" />);
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS + 120));

  rerender(<Probe key="a" slot="active" />);
  const active = container.querySelector<HTMLElement>("[data-slot='active']");
  expect(active?.getAttribute("data-visible")).toBe("true");
  expect(active?.getAttribute("data-fading")).toBe("true");
  expect(active?.getAttribute("data-class")).toBe(
    "motion-safe:animate-blurhash-reveal-pulse",
  );
  expect(active?.style.getPropertyValue("--blurhash-reveal-delay")).toBe(
    "-120ms",
  );
  expect(active?.style.getPropertyValue("--blurhash-pulse-delay")).toBe(
    "-120ms",
  );
});

test("skips fade animation and preserves pulse phase when handoff occurs after fade completes", () => {
  function Probe({ slot }: { slot: "neighbor" | "active" }) {
    const reveal = useDelayedBlurhashReveal({
      timelineKey: "file-image:6:/handoff-done.png",
      active: true,
    });
    return (
      <div
        data-slot={slot}
        data-visible={reveal.visible}
        data-fading={reveal.fading}
        data-class={reveal.className ?? ""}
        style={reveal.style}
      />
    );
  }

  const { container, rerender } = render(<Probe key="n" slot="neighbor" />);
  act(() =>
    vi.advanceTimersByTime(
      BLURHASH_REVEAL_DELAY_MS + BLURHASH_REVEAL_FADE_MS + 200,
    ),
  );

  rerender(<Probe key="a" slot="active" />);
  const active = container.querySelector<HTMLElement>("[data-slot='active']");
  expect(active?.getAttribute("data-visible")).toBe("true");
  expect(active?.getAttribute("data-fading")).toBe("false");
  expect(active?.getAttribute("data-class")).toBe(
    "motion-safe:animate-blurhash-pulse",
  );
  expect(active?.style.getPropertyValue("--blurhash-reveal-delay")).toBe("");
  expect(active?.style.getPropertyValue("--blurhash-pulse-delay")).toBe(
    `-${BLURHASH_REVEAL_FADE_MS + 200}ms`,
  );
});

test("starts a fresh delay after an unhanded-off unmount completes", async () => {
  const first = renderHook(() =>
    useDelayedBlurhashReveal({
      timelineKey: "file-image:7:/revisit.png",
      active: true,
    }),
  );

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS + 100));
  expect(first.result.current.visible).toBe(true);

  first.unmount();
  // Drain the microtask cleanup
  await act(async () => {});

  const second = renderHook(() =>
    useDelayedBlurhashReveal({
      timelineKey: "file-image:7:/revisit.png",
      active: true,
    }),
  );
  expect(second.result.current.visible).toBe(false);
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
  expect(second.result.current.visible).toBe(true);
});

test("resets cleanly when timelineKey changes on a mounted consumer", () => {
  const { result, rerender } = renderHook(
    ({ key }) =>
      useDelayedBlurhashReveal({
        timelineKey: key,
        active: true,
      }),
    { initialProps: { key: "review-image:10:/q72.webp" } },
  );

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
  expect(result.current.visible).toBe(true);

  rerender({ key: "review-image:10:/q80.webp" });
  expect(result.current.visible).toBe(false);

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
  expect(result.current.visible).toBe(true);
});

test("starts fade from zero even if the reveal timer fires late due to main-thread jitter", () => {
  let now = 1000;
  vi.spyOn(Date, "now").mockImplementation(() => now);
  const { result } = renderHook(() =>
    useDelayedBlurhashReveal({
      timelineKey: "file-image:11:/jitter.png",
      active: true,
    }),
  );

  // Simulate setTimeout firing 25ms late
  now += BLURHASH_REVEAL_DELAY_MS + 25;
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));

  expect(result.current.visible).toBe(true);
  expect(result.current.fading).toBe(true);
  expect(result.current.style).toEqual({
    "--blurhash-reveal-duration": `${BLURHASH_REVEAL_FADE_MS}ms`,
  });
});
