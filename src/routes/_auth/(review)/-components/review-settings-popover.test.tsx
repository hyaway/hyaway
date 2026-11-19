// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewSettingsPopover } from "./review-settings-popover";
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
  ReviewQueueSettings: () => <div data-testid="queue-settings" />,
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
  RatingsSettings: () => <div data-testid="ratings-settings" />,
}));
vi.mock("@/components/settings/review-controls-settings", () => ({
  REVIEW_CONTROLS_SETTINGS_TITLE: "Review controls",
  ReviewControlsSettings: () => <div data-testid="controls-settings" />,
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
