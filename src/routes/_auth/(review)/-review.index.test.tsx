// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Route } from "./review.index";
import type { ReviewHistoryEntry } from "@/stores/review-queue-store";

const state = vi.hoisted(() => ({
  history: [] as Array<ReviewHistoryEntry>,
  immersive: false,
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
  useReviewQueueIsComplete: () => false,
  useReviewQueueIsEmpty: () => false,
}));
vi.mock("@/stores/review-settings-store", () => ({
  useReviewImmersiveMode: () => state.immersive,
}));
vi.mock("./-components/review-swipe-deck", () => ({
  useReviewSwipeDeck: () => ({ bindings: {}, visibleFileIds: [1, 2] }),
  ReviewSwipeDeckVisual: () => <div data-testid="deck" />,
}));
vi.mock("./-components/review-stats-breakdown", () => ({
  ReviewStatsBreakdown: ({ className }: { className?: string }) => (
    <div data-testid="stats" className={className}>
      Counts
    </div>
  ),
}));
vi.mock("./-components/use-review-immersive-effects", () => ({
  useReviewImmersiveEffects: () => {},
}));
vi.mock("./-components/review-settings-popover", () => ({
  ReviewSettingsPopover: () => null,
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
  PageHeaderActions: () => null,
}));
vi.mock("@/components/ui-primitives/tooltip", () => ({
  Tooltip: () => null,
  TooltipTrigger: () => null,
  TooltipContent: () => null,
}));

function Page() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Review route component is missing");
  return <Component />;
}
beforeEach(async () => {
  state.history = [];
  state.immersive = false;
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

test("reserves the stats row before the first decision so counts cannot resize the deck", async () => {
  const { container } = render(<Page />);
  await screen.findByTestId("deck");
  const row = container.querySelector("[data-review-stats]");
  expect(row).not.toBeNull();
  expect(row?.classList.contains("h-9")).toBe(true);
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
  expect(container.querySelector("[data-review-stats]")).toBe(row);
  expect(screen.getByTestId("stats").parentElement).toBe(row);
  expect(screen.getByTestId("stats").classList.contains("flex-nowrap")).toBe(
    true,
  );
});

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
  },
);
