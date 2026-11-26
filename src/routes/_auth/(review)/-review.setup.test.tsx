// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Route } from "./review.setup";
import type * as Router from "@tanstack/react-router";

const state = vi.hoisted(() => ({
  empty: true,
  complete: false,
}));

vi.mock("@/stores/review-queue-store", () => ({
  getReviewQueueIsEmpty: () => state.empty,
  getReviewQueueIsComplete: () => state.complete,
  useReviewQueueIsEmpty: () => state.empty,
  useReviewQueueIsComplete: () => state.complete,
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  Navigate: ({ to }: { to: string }) => (
    <div data-testid="redirect" data-to={to} />
  ),
}));
vi.mock("./-components/review-settings-popover", () => ({
  ReviewSettingsPopover: ({ preparing = false }: { preparing?: boolean }) => (
    <div data-testid="settings" data-preparing={String(preparing)} />
  ),
}));
vi.mock("@/components/settings/swipe-bindings/swipe-bindings-config", () => ({
  SwipeBindingsConfig: () => <div data-testid="swipe-bindings" />,
}));
vi.mock("@/components/page-shell/page-header-actions", () => ({
  PageHeaderActions: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("@/components/ui-primitives/button", () => ({
  LinkButton: ({ children }: { children: React.ReactNode }) => (
    <a>{children}</a>
  ),
}));

function Page() {
  const Component = Route.options.component;
  if (!Component) throw new Error("Review setup route component is missing");
  return <Component />;
}

beforeEach(async () => {
  state.empty = true;
  state.complete = false;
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

test("renders preparation settings and swipe bindings when queue is empty", async () => {
  render(<Page />);
  const settings = await screen.findByTestId("settings");
  expect(settings.getAttribute("data-preparing")).toBe("true");
  expect(screen.getByTestId("swipe-bindings")).toBeTruthy();
  expect(
    screen.getByText(
      "No items in review queue. Add files from a page to start reviewing.",
    ),
  ).toBeTruthy();
});

test.each([
  { label: "active", complete: false, target: "/review" },
  { label: "completed", complete: true, target: "/review/results" },
])(
  "redirects back to $target when queue is $label",
  async ({ complete, target }) => {
    state.empty = false;
    state.complete = complete;
    render(<Page />);
    expect(
      (await screen.findByTestId("redirect")).getAttribute("data-to"),
    ).toBe(target);
    expect(screen.queryByTestId("swipe-bindings")).toBeNull();
  },
);
