// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewStatsBreakdown } from "./review-stats-breakdown";
import type { ReactNode } from "react";
import type * as Router from "@tanstack/react-router";
import type { SwipeBindings } from "@/stores/review-settings-store";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  Link: ({
    params,
    children,
    className,
    "aria-label": label,
  }: {
    params: { direction: string };
    children: ReactNode;
    className?: string;
    "aria-label"?: string;
  }) => (
    <a
      href={`/review/results/${params.direction}`}
      className={className}
      aria-label={label}
    >
      {children}
    </a>
  ),
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({ ratingServicesByKey: new Map() }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useLocalTagServices: () => ({ localTagServicesByKey: new Map() }),
}));

const bindings: SwipeBindings = {
  left: { fileAction: "archive" },
  right: { fileAction: "trash" },
  up: { fileAction: "skip" },
  down: { fileAction: "skip" },
};
afterEach(cleanup);

test("links all four populated summary items to their respective galleries", () => {
  render(
    <ReviewStatsBreakdown
      stats={{ left: 3, right: 2, up: 1, down: 4 }}
      bindings={bindings}
      variant="grid"
      hideZero={false}
    />,
  );
  const links = screen.getAllByRole("link");
  expect(links).toHaveLength(4);
  expect(links.map((link) => link.getAttribute("href"))).toEqual([
    "/review/results/left",
    "/review/results/down",
    "/review/results/up",
    "/review/results/right",
  ]);
  expect(
    screen.getByRole("link", { name: "Open Skip gallery (up, 1 file)" }),
  ).toBeTruthy();
  for (const link of links) {
    expect(link.classList.contains("focus-visible:ring-2")).toBe(true);
    expect(link.firstElementChild?.classList.contains("p-2")).toBe(true);
  }
});

test("keeps zero-count summary items visible but non-interactive", () => {
  render(
    <ReviewStatsBreakdown
      stats={{ left: 3, right: 0, up: 0, down: 0 }}
      bindings={bindings}
      variant="grid"
      hideZero={false}
    />,
  );
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(screen.getAllByText("0")).toHaveLength(3);
  for (const count of screen.getAllByText("0"))
    expect(count.closest("a")).toBeNull();
});

test("leaves active Review's compact counters as detail buttons rather than gallery links", () => {
  render(
    <ReviewStatsBreakdown
      stats={{ left: 3, right: 0, up: 0, down: 0 }}
      bindings={bindings}
      variant="inline"
      showLabels={false}
    />,
  );
  expect(screen.queryByRole("link")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Show Archive details" }),
  ).toBeTruthy();
});
