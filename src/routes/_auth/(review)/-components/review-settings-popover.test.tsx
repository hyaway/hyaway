// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import {
  ReviewResultsSettingsPopover,
  ReviewSettingsPopover,
} from "./review-settings-popover";
import type { ReactNode } from "react";

const services = vi.hoisted(() => ({ hasRatings: true }));

vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useHasRatingServices: () => services.hasRatings,
}));
vi.mock("@/components/settings/settings-popover", () => ({
  SettingsPopover: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/settings/review-queue-settings", () => ({
  REVIEW_QUEUE_SETTINGS_TITLE: "Review queue",
  ReviewQueueSettings: ({ hideClearQueue }: { hideClearQueue: boolean }) => (
    <div
      data-testid="queue-settings"
      data-hide-clear={String(hideClearQueue)}
    />
  ),
}));
vi.mock("@/components/settings/file-viewer-settings", () => ({
  FILE_VIEWER_SETTINGS_TITLE: "Media viewer",
  FileViewerSettings: ({
    showReviewDisplayMode,
    hideExpandedSettings,
  }: {
    showReviewDisplayMode: boolean;
    hideExpandedSettings: boolean;
  }) => (
    <div
      data-testid="viewer-settings"
      data-review-display={String(showReviewDisplayMode)}
      data-hide-expanded={String(hideExpandedSettings)}
    />
  ),
}));
vi.mock("@/components/settings/file-detail-settings", () => ({
  FILE_DETAIL_SETTINGS_TITLE: "File details",
  FileDetailSettings: () => <div data-testid="detail-settings" />,
}));
vi.mock("@/components/settings/quick-actions-settings", () => ({
  QUICK_ACTIONS_SETTINGS_TITLE: "Quick actions",
  QuickActionsSettings: ({ idPrefix }: { idPrefix: string }) => (
    <div data-testid="quick-actions-settings" data-prefix={idPrefix} />
  ),
}));
vi.mock("@/components/settings/ratings-settings", () => ({
  RATINGS_SETTINGS_TITLE: "Ratings",
  RatingsSettings: ({ showReviewSetting }: { showReviewSetting?: boolean }) => (
    <div
      data-testid="ratings-settings"
      data-show-review={String(showReviewSetting)}
    />
  ),
}));
vi.mock("@/components/settings/review-controls-settings", () => ({
  REVIEW_CONTROLS_SETTINGS_TITLE: "Review controls",
  ReviewControlsSettings: ({
    hideSwipeActions,
    swipeActionsContent,
  }: {
    hideSwipeActions: boolean;
    swipeActionsContent?: ReactNode;
  }) => (
    <div
      data-testid="controls-settings"
      data-hide-swipe={String(hideSwipeActions)}
      data-has-summary={String(Boolean(swipeActionsContent))}
    />
  ),
}));
vi.mock("./review-swipe-actions-summary", () => ({
  ReviewSwipeActionsSummary: () => <div data-testid="swipe-summary" />,
}));
vi.mock("@/components/settings/thumbnail-gallery-display-settings", () => ({
  GalleryBackgroundSettings: () => <div data-testid="background-settings" />,
  GalleryEntryAnimationSettings: () => <div data-testid="entry-settings" />,
  GalleryHorizontalGapSettings: () => <div data-testid="gap-settings" />,
  GalleryHoverSettings: () => <div data-testid="hover-settings" />,
  GalleryQuickActionsDisplaySettings: () => (
    <div data-testid="display-settings" />
  ),
}));

afterEach(cleanup);

test.each([true, false])(
  "exposes shared quick actions in Review settings (ratings: %s)",
  (hasRatings) => {
    services.hasRatings = hasRatings;
    const { container } = render(<ReviewSettingsPopover />);

    expect(screen.getByRole("heading", { name: "Quick actions" })).toBeTruthy();
    expect(
      screen.getByTestId("quick-actions-settings").getAttribute("data-prefix"),
    ).toBe("popover-");
    expect(
      screen.getByTestId("viewer-settings").getAttribute("data-review-display"),
    ).toBe("true");
    expect(
      screen.getByTestId("viewer-settings").getAttribute("data-hide-expanded"),
    ).toBe("true");
    expect(
      screen.getByTestId("controls-settings").getAttribute("data-has-summary"),
    ).toBe("true");
    expect(
      Array.from(container.querySelectorAll("[data-testid]")).map((element) =>
        element.getAttribute("data-testid"),
      ),
    ).toEqual([
      "viewer-settings",
      "queue-settings",
      "controls-settings",
      "detail-settings",
      "quick-actions-settings",
      ...(hasRatings ? ["ratings-settings"] : []),
    ]);
  },
);

test("prepares a review without duplicating the page's swipe editor or empty queue controls", () => {
  services.hasRatings = true;
  render(<ReviewSettingsPopover preparing />);
  expect(
    screen.getByTestId("controls-settings").getAttribute("data-hide-swipe"),
  ).toBe("true");
  expect(
    screen.getByTestId("controls-settings").getAttribute("data-has-summary"),
  ).toBe("false");
  expect(
    screen.getByTestId("queue-settings").getAttribute("data-hide-clear"),
  ).toBe("true");
  expect(screen.queryByTestId("detail-settings")).toBeNull();
  expect(screen.getByTestId("viewer-settings")).toBeTruthy();
  expect(screen.getByTestId("quick-actions-settings")).toBeTruthy();
  expect(screen.getByTestId("ratings-settings")).toBeTruthy();
});

test.each([true, false])(
  "results show filmstrip settings and applicable shared controls (ratings: %s)",
  (hasRatings) => {
    services.hasRatings = hasRatings;
    render(<ReviewResultsSettingsPopover />);
    expect(screen.getByRole("heading", { name: "Filmstrips" })).toBeTruthy();
    for (const id of [
      "background-settings",
      "entry-settings",
      "gap-settings",
      "hover-settings",
      "display-settings",
      "quick-actions-settings",
    ]) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.queryByTestId("viewer-settings")).toBeNull();
    expect(screen.queryByTestId("queue-settings")).toBeNull();
    expect(screen.queryByTestId("controls-settings")).toBeNull();
    expect(screen.queryByTestId("detail-settings")).toBeNull();
    if (hasRatings) {
      expect(
        screen.getByTestId("ratings-settings").getAttribute("data-show-review"),
      ).toBe("false");
    } else {
      expect(screen.queryByTestId("ratings-settings")).toBeNull();
    }
  },
);
