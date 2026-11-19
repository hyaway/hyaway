// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ThumbnailGalleryDisplaySettingsContent } from "./thumbnail-gallery-display-settings-popover";

const services = vi.hoisted(() => ({ hasRatings: true }));

vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useHasRatingServices: () => services.hasRatings,
}));
vi.mock("@/components/settings/thumbnail-gallery-display-settings", () => ({
  THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE: "Thumbnail gallery",
  TAGS_SIDEBAR_SETTINGS_TITLE: "Tags sidebar",
  ThumbnailGalleryDisplaySettings: () => (
    <div data-testid="thumbnail-settings" />
  ),
  TagsSidebarSettings: () => <div data-testid="tags-sidebar-settings" />,
}));
vi.mock("@/components/settings/quick-actions-settings", () => ({
  QUICK_ACTIONS_SETTINGS_TITLE: "Quick actions",
  QuickActionsSettings: () => <div data-testid="quick-actions-settings" />,
}));
vi.mock("@/components/settings/ratings-settings", () => ({
  RATINGS_SETTINGS_TITLE: "Ratings",
  RatingsSettings: () => <div data-testid="ratings-settings" />,
}));

afterEach(cleanup);

test.each([true, false])(
  "shows standalone quick actions alongside thumbnail and rating settings (ratings: %s)",
  (hasRatings) => {
    services.hasRatings = hasRatings;
    const { container } = render(<ThumbnailGalleryDisplaySettingsContent />);
    expect(
      Array.from(container.querySelectorAll("[data-testid]")).map((element) =>
        element.getAttribute("data-testid"),
      ),
    ).toEqual([
      "thumbnail-settings",
      "quick-actions-settings",
      ...(hasRatings ? ["ratings-settings"] : []),
      "tags-sidebar-settings",
    ]);
    expect(screen.getByText("Quick actions")).toBeTruthy();
    expect(screen.getByText("Tags sidebar")).toBeTruthy();
    expect(screen.getByTestId("quick-actions-settings").parentElement).toBe(
      screen.getByTestId("thumbnail-settings").parentElement,
    );
  },
);
