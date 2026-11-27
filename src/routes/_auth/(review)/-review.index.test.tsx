// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Route } from "./review.index";
import type { ReviewHistoryEntry } from "@/stores/review-queue-store";
import type * as Router from "@tanstack/react-router";

const state = vi.hoisted(() => ({
  history: [] as Array<ReviewHistoryEntry>,
  immersive: false,
  complete: false,
  empty: false,
  deckMounted: vi.fn(),
  deckUnmounted: vi.fn(),
  listeners: new Set<() => void>(),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewDirectionStats: () => ({
    left: state.history.length,
    right: 0,
    up: 0,
    down: 0,
  }),
  useReviewQueueActions: () => ({ skipToEnd: vi.fn() }),
  useReviewQueueCount: () => 3,
  useReviewQueueCurrentFileId: () => 1,
  useReviewQueueCurrentIndex: () => state.history.length,
  useReviewQueueHistory: () =>
    useSyncExternalStore(
      (listener) => {
        state.listeners.add(listener);
        return () => {
          state.listeners.delete(listener);
        };
      },
      () => state.history,
    ),
  useReviewQueueIsComplete: () =>
    useSyncExternalStore(
      (listener) => {
        state.listeners.add(listener);
        return () => {
          state.listeners.delete(listener);
        };
      },
      () => state.complete,
    ),
  useReviewQueueIsEmpty: () => state.empty,
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useRouter: () => ({
    routesById: {},
    loadRouteChunk: vi.fn(),
  }),
  Navigate: ({ to }: { to: string }) => (
    <div data-testid="redirect" data-to={to} />
  ),
}));
vi.mock("@/stores/review-settings-store", () => ({
  useReviewImmersiveMode: () => state.immersive,
}));
vi.mock("./-components/review-swipe-deck", () => ({
  useReviewSwipeDeck: () => {
    useEffect(() => {
      state.deckMounted();
      return () => state.deckUnmounted();
    }, []);
    return { bindings: {}, visibleFileIds: [1, 2] };
  },
  ReviewSwipeDeckVisual: () => <div data-testid="deck" />,
}));
vi.mock("./-components/review-stats-breakdown", () => ({
  ReviewStatsBreakdown: ({
    className,
    showLabels,
  }: {
    className?: string;
    showLabels?: boolean;
  }) => (
    <div
      data-testid="stats"
      data-compact={showLabels === false}
      className={className}
    >
      Counts
    </div>
  ),
}));
vi.mock("./-components/use-review-immersive-effects", () => ({
  useReviewImmersiveEffects: () => {},
}));
vi.mock("./-components/review-settings-popover", () => ({
  ReviewSettingsPopover: ({ preparing = false }: { preparing?: boolean }) => (
    <div data-testid="settings" data-preparing={String(preparing)} />
  ),
}));
vi.mock("./-components/review-completion", () => ({
  ReviewCompletion: () => null,
}));
vi.mock("./-components/review-footer", () => ({ ReviewFooter: () => null }));
vi.mock("@/components/tag/file-tags-sidebar", () => ({
  FileTagsSidebar: () => null,
}));
vi.mock("@/components/settings/swipe-bindings/swipe-bindings-config", () => ({
  SwipeBindingsConfig: () => null,
}));
vi.mock("@/components/page-shell/page-header-actions", () => ({
  PageHeaderActions: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui-primitives/tooltip", () => ({
  Tooltip: () => null,
  TooltipTrigger: () => null,
  TooltipContent: () => null,
}));
vi.mock("@/components/ui-primitives/button", () => ({
  Button: ({ children }: { children: React.ReactNode }) => (
    <button>{children}</button>
  ),
  LinkButton: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
}));

function Page() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Review route component is missing");
  return <Component />;
}
beforeEach(async () => {
  state.history = [];
  state.immersive = false;
  state.complete = false;
  state.empty = false;
  state.deckMounted.mockClear();
  state.deckUnmounted.mockClear();
  const Component = Route.options.component;
  if (
    Component &&
    "preload" in Component &&
    typeof Component.preload === "function"
  ) {
    await Component.preload();
  }
});
afterEach(cleanup);

test("active review renders settings without preparing mode", async () => {
  render(<Page />);
  const settings = await screen.findByTestId("settings");
  expect(settings.getAttribute("data-preparing")).toBe("false");
});

test("completion unmounts active decision handlers and redirects to Results", async () => {
  render(<Page />);
  await screen.findByTestId("deck");
  expect(state.deckMounted).toHaveBeenCalledTimes(1);
  act(() => {
    state.complete = true;
    for (const listener of state.listeners) listener();
  });
  expect(screen.getByTestId("redirect").getAttribute("data-to")).toBe(
    "/review/results",
  );
  expect(screen.queryByTestId("deck")).toBeNull();
  expect(state.deckUnmounted).toHaveBeenCalledTimes(1);
});

test.each([
  ["completed", "/review/results"],
  ["empty", "/review/setup"],
] as const)(
  "does not mount decision handlers and redirects when opened with an %s queue",
  async (queueState, target) => {
    state.complete = queueState === "completed";
    state.empty = queueState === "empty";
    render(<Page />);
    const redirectEl = await screen.findByTestId("redirect");
    expect(redirectEl.getAttribute("data-to")).toBe(target);
    expect(state.deckMounted).not.toHaveBeenCalled();
  },
);

test.each([false, true])(
  "uses compact counters in the existing progress row without a separate overview (immersive=%s)",
  async (immersive) => {
    state.immersive = immersive;
    const { container } = render(<Page />);
    await screen.findByTestId("deck");
    const row = container.querySelector("[data-review-progress]");
    expect(row).not.toBeNull();
    expect(container.querySelector("[data-review-stats]")).toBeNull();
    expect(screen.queryByTestId("stats")).toBeNull();
    act(() => {
      state.history = [
        {
          fileId: 1,
          direction: "left",
          fileAction: "skip",
          restore: { fileState: null },
        },
      ];
      for (const listener of state.listeners) listener();
    });
    expect(container.querySelector("[data-review-progress]")).toBe(row);
    expect(screen.getByTestId("stats").getAttribute("data-compact")).toBe(
      "true",
    );
    expect(screen.getByTestId("stats").parentElement).toBe(row);
    expect(screen.getByTestId("stats").classList.contains("flex-nowrap")).toBe(
      true,
    );
  },
);

test.each([false, true])(
  "uses available page width without an extra horizontal inset (immersive=%s)",
  async (immersive) => {
    state.immersive = immersive;
    render(<Page />);
    await screen.findByTestId("deck");
    const wrapper = screen.getByTestId("deck").parentElement;
    expect(wrapper?.classList.contains("px-4")).toBe(false);
    expect(wrapper?.classList.contains("p-4")).toBe(false);
    expect(wrapper?.classList.contains("-mx-4")).toBe(!immersive);
    expect(wrapper?.classList.contains("sm:-mx-6")).toBe(!immersive);
    expect(wrapper?.classList.contains("-mb-4")).toBe(!immersive);
    const header = screen
      .getByTestId("deck")
      .parentElement?.parentElement?.querySelector("[data-review-progress]");
    expect(header?.classList.contains("px-4")).toBe(true);
    expect(header?.classList.contains("-mx-4")).toBe(!immersive);
    expect(header?.classList.contains("sm:-mx-6")).toBe(!immersive);
  },
);

test("keeps immersive review cards above the progress bar while staying below z-50 overlays and sidebars", async () => {
  state.immersive = true;
  const { container } = render(<Page />);
  await screen.findByTestId("deck");
  const progress = container.querySelector("[data-review-progress]");
  const deckWrapper = screen.getByTestId("deck").parentElement;
  const root = deckWrapper?.parentElement;

  expect(root?.className).toContain("fixed");
  expect(root?.className).toContain("inset-0");
  expect(root?.className).toContain("z-45");
  expect(progress?.className).not.toMatch(/\bz-\d+/);
  expect(deckWrapper?.className).not.toMatch(/\bz-\d+/);
});
