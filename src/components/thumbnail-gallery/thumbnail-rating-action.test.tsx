// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { IconHeartBolt } from "@tabler/icons-react";
import {
  ThumbnailCommandIcon,
  ThumbnailRatingActionButton,
} from "./thumbnail-rating-action";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));

afterEach(cleanup);

const likes: RatingServiceInfo = {
  name: "Favourites",
  type: ServiceType.RATING_LIKE,
  type_pretty: "like/dislike",
  star_shape: "heart",
};

test.each([true, false])(
  "preset %s is filled and pressed only when its value is applied",
  (target) => {
    const operation = {
      type: "set",
      serviceKey: "likes",
      value: target,
    } as const;
    const { container, rerender } = render(
      <ThumbnailRatingActionButton
        aria-label="Rate"
        rating={{ operation, service: likes, value: null }}
      />,
    );
    expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(container.querySelector(".tabler-icon-heart-filled")).toBeNull();
    rerender(
      <ThumbnailRatingActionButton
        aria-label="Rate"
        rating={{ operation, service: likes, value: target }}
      />,
    );
    expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(container.querySelector(".tabler-icon-heart-filled")).not.toBeNull();
    expect(container.querySelector(".tabler-icon-backslash") !== null).toBe(
      !target,
    );
  },
);

test("a zero-star preset displays zero and is selected rather than being treated as unset", () => {
  const service: RatingServiceInfo = {
    name: "Quality",
    type: ServiceType.RATING_NUMERICAL,
    type_pretty: "numerical",
    star_shape: "fat star",
    min_stars: 0,
    max_stars: 5,
  };
  render(
    <ThumbnailRatingActionButton
      aria-label="Rate"
      rating={{
        operation: { type: "set", serviceKey: "stars", value: 0 },
        service,
        value: 0,
      }}
    />,
  );
  expect(screen.getByRole("button").getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("0")).toBeTruthy();
});

test.each([
  [1, "+"],
  [-1, "-"],
] as const)(
  "adjustment %s uses the service icon with a %s suffix, not a toggle",
  (delta, suffix) => {
    const service: RatingServiceInfo = {
      name: "Count",
      type: ServiceType.RATING_INC_DEC,
      type_pretty: "inc/dec",
      star_shape: "incDecServiceIcon",
      colours: {
        like: { brush: "#50C878", pen: "#123456" },
        mixed: { brush: "#888888", pen: "#888888" },
      },
    };
    const { container, rerender } = render(
      <ThumbnailRatingActionButton
        aria-label="Adjust"
        rating={{
          operation: { type: "adjust", serviceKey: "count", delta },
          service,
          value: 3,
        }}
      />,
    );
    expect(
      container.querySelector(".tabler-icon-square-filled"),
    ).not.toBeNull();
    expect(screen.getByText(suffix)).toBeTruthy();
    const icon = container.querySelector("svg");
    if (!icon) throw new Error("Missing counter service icon.");
    expect(getComputedStyle(icon).color).toBe("rgb(80, 200, 120)");
    expect(getComputedStyle(screen.getByText(suffix)).color).not.toBe(
      getComputedStyle(icon).color,
    );
    expect(screen.getByRole("button").hasAttribute("aria-pressed")).toBe(false);
    rerender(
      <ThumbnailCommandIcon
        command={{
          id: "rating",
          label: "Adjust",
          icon: IconHeartBolt,
          onClick: vi.fn(),
          rating: {
            service,
            operation: { type: "adjust", serviceKey: "count", delta },
            value: 3,
          },
        }}
      />,
    );
    expect(
      container.querySelector(".tabler-icon-square-filled"),
    ).not.toBeNull();
    expect(screen.queryByText(suffix)).toBeNull();
  },
);

test("rating menu icons omit the preset number and keep the service shape", () => {
  const service: RatingServiceInfo = {
    name: "Quality",
    type: ServiceType.RATING_NUMERICAL,
    type_pretty: "numerical",
    star_shape: "fat star",
    min_stars: 0,
    max_stars: 5,
  };
  const { container } = render(
    <ThumbnailCommandIcon
      command={{
        id: "rating",
        label: "Rate",
        icon: IconHeartBolt,
        onClick: vi.fn(),
        rating: {
          service,
          operation: { type: "set", serviceKey: "stars", value: 3 },
          value: null,
        },
      }}
    />,
  );
  expect(container.querySelector(".tabler-icon-carambola")).not.toBeNull();
  expect(screen.queryByText("3")).toBeNull();
});
