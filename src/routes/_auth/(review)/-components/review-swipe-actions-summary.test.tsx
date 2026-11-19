// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ServiceType } from "@/integrations/hydrus-api/models";
import { ReviewSwipeActionsSummary } from "./review-swipe-actions-summary";
import type {
  LocalTagServiceInfo,
  RatingServiceInfo,
} from "@/integrations/hydrus-api/models";
import type * as ReviewSettingsStore from "@/stores/review-settings-store";

vi.mock("./review-swipe-deck", () => ({
  useReviewBindings: () => ({
    bindings: {
      left: {
        fileAction: "archive",
        secondaryActions: [
          {
            id: "1",
            actionType: "tag",
            type: "add",
            serviceKey: "tags",
            tag: "series:example",
          },
          {
            id: "2",
            actionType: "rating",
            type: "setLike",
            serviceKey: "rating",
            value: true,
          },
        ],
      },
      down: { fileAction: "undo" },
      up: {
        fileAction: "skip",
        secondaryActions: [
          {
            id: "3",
            actionType: "tag",
            type: "remove",
            serviceKey: "tags",
            tag: "old",
          },
        ],
      },
      right: { fileAction: "trash" },
    },
  }),
}));
vi.mock("@/stores/review-settings-store", async (original) => ({
  ...(await original<typeof ReviewSettingsStore>()),
  useActiveReviewBindingProfileName: () => "My profile",
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({
    isFetched: true,
    ratingServicesByKey: new Map([
      [
        "rating",
        {
          name: "Favorites",
          type: ServiceType.RATING_LIKE,
        } as RatingServiceInfo,
      ],
    ]),
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useLocalTagServices: () => ({
    isFetched: true,
    localTagServicesByKey: new Map([
      [
        "tags",
        {
          name: "Tags",
          type: ServiceType.LOCAL_TAG_DOMAIN,
        } as LocalTagServiceInfo,
      ],
    ]),
  }),
}));

afterEach(cleanup);

test("summarizes the active profile and effective actions without editor controls", () => {
  render(<ReviewSwipeActionsSummary />);
  expect(screen.getByText("My profile")).toBeTruthy();
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Up",
    "Down",
    "Left",
    "Right",
  ]);
  const rows = screen.getAllByRole("definition");
  expect(rows.map((row) => row.textContent)).toEqual([
    "Skip\n-old",
    "Undo",
    "Archive\n+series:example\nFavorites: like",
    "Trash",
  ]);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
});
