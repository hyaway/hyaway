// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { DEFAULT_SWIPE_BINDINGS } from "@/stores/review-settings-store";
import {
  useReviewQueueActions,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import { Route as LayoutRoute } from "./review.results";
import { Route as IndexRoute } from "./review.results.index";
import "./review";
import type * as Router from "@tanstack/react-router";
import type { ComponentProps } from "react";
import type { ReviewCompletion } from "./-components/review-completion";

const registered = vi.hoisted(
  () =>
    new Map<
      string,
      {
        beforeLoad?: () => { getTitle?: () => string };
      }
    >(),
);
const handlers = vi.hoisted(() => ({ activeDeck: vi.fn() }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  createFileRoute:
    (path: string) =>
    (options: { beforeLoad?: () => { getTitle?: () => string } }) => {
      registered.set(path, options);
      return { options };
    },
  Outlet: () => <div data-testid="outlet" />,
  Navigate: ({ to }: { to: string }) => (
    <div data-testid="redirect" data-to={to} />
  ),
  redirect: (options: { to: string }) => ({ redirect: options.to }),
}));
vi.mock("./-components/review-swipe-deck", () => ({
  useReviewBindings: () => ({ bindings: DEFAULT_SWIPE_BINDINGS }),
  useReviewSwipeDeck: handlers.activeDeck,
}));
vi.mock("./-components/review-completion", () => ({
  ReviewCompletion: ({ stats }: ComponentProps<typeof ReviewCompletion>) => (
    <div
      data-testid="completion"
      data-count={stats.left + stats.right + stats.up + stats.down}
    />
  ),
}));
vi.mock("./-components/review-settings-popover", () => ({
  ReviewResultsSettingsPopover: () => <div data-testid="results-settings" />,
}));
vi.mock("@/components/page-shell/page-header-actions", () => ({
  PageHeaderActions: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/page-shell/page-permission-gate", () => ({
  PagePermissionGate: ({ children }: { children: React.ReactNode }) => children,
}));

vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let actions: ReturnType<typeof useReviewQueueActions>;
beforeEach(async () => {
  handlers.activeDeck.mockClear();
  actions = renderHook(useReviewQueueActions).result.current;
  act(() => {
    actions.setQueue([42, 43]);
    actions.recordAction({
      fileId: 42,
      direction: "left",
      fileAction: "skip",
      restore: { fileState: null },
    });
    actions.skipToEnd();
  });
  for (const route of [LayoutRoute, IndexRoute]) {
    const component = route.options.component;
    if (
      component &&
      "preload" in component &&
      typeof component.preload === "function"
    )
      await component.preload();
  }
});
afterEach(() => {
  cleanup();
  act(() => actions.clearQueue());
});
function Page({ index = false }: { index?: boolean }) {
  const component = index
    ? IndexRoute.options.component
    : LayoutRoute.options.component;
  if (!component) throw new Error("Result component missing");
  const Component = component;
  return <Component />;
}
function load() {
  const loader = registered.get("/_auth/(review)/review/results")?.beforeLoad;
  if (!loader) throw new Error("Results layout loader missing");
  return loader();
}

test("uses filmstrip settings on the results summary", () => {
  render(<Page index />);
  expect(screen.getByTestId("results-settings")).toBeTruthy();
});

test("allows a concluded review, including early ending, and names the Results breadcrumb", () => {
  expect(load().getTitle?.()).toBe("Review results");
  render(<Page />);
  expect(screen.getByTestId("outlet")).toBeTruthy();
});

test("omits the redundant Review queue ancestor only for completed sessions", () => {
  const loadReview = registered.get("/_auth/(review)/review")?.beforeLoad;
  if (!loadReview) throw new Error("Review parent loader missing");
  expect(loadReview().getTitle).toBeUndefined();
  act(() => actions.setQueue([99]));
  expect(loadReview().getTitle?.()).toBe("Review queue");
});

test.each(["active", "empty"])(
  "redirects direct Results URLs for an %s review",
  (state) => {
    act(() =>
      state === "empty" ? actions.clearQueue() : actions.setQueue([99]),
    );
    expect(() => load()).toThrow(
      expect.objectContaining({ redirect: "/review" }),
    );
    render(<Page />);
    expect(screen.getByTestId("redirect").getAttribute("data-to")).toBe(
      "/review",
    );
    expect(screen.queryByTestId("outlet")).toBeNull();
  },
);

test.each(["new review", "clear queue"])(
  "closes an open result layout after %s",
  (operation) => {
    render(<Page />);
    act(() =>
      operation === "new review"
        ? actions.setQueue([99])
        : actions.clearQueue(),
    );
    expect(screen.queryByTestId("outlet")).toBeNull();
    expect(screen.getByTestId("redirect").getAttribute("data-to")).toBe(
      "/review",
    );
  },
);

test("renders Results without mounting decision handlers or letting shortcuts change history", () => {
  render(<Page index />);
  expect(screen.getByTestId("completion").getAttribute("data-count")).toBe("1");
  for (const key of [
    "z",
    "Backspace",
    "ArrowLeft",
    "ArrowRight",
    "ArrowUp",
    "ArrowDown",
    "t",
  ]) {
    fireEvent.keyDown(window, { key });
  }
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  expect(handlers.activeDeck).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
});
