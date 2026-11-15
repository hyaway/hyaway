// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  getConfiguredRatingOperation,
  getRatingChange,
  isValidRatingValue,
} from "./file-rating-operations";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

const services = {
  like: {
    name: "Like",
    type_pretty: "like",
    type: ServiceType.RATING_LIKE,
    star_shape: "heart",
  },
  stars: {
    name: "Stars",
    type_pretty: "numerical",
    type: ServiceType.RATING_NUMERICAL,
    star_shape: "fat star",
    min_stars: 1,
    max_stars: 5,
  },
  count: {
    name: "Count",
    type_pretty: "count",
    type: ServiceType.RATING_INC_DEC,
    star_shape: "incDecServiceIcon",
  },
} satisfies Record<string, RatingServiceInfo>;

test.each([false, null, 0])(
  "configured ratings preserve the explicit value %j",
  (value) => {
    expect(
      getConfiguredRatingOperation({
        type: "set",
        serviceKey: "service",
        value,
      }),
    ).toEqual({
      type: "set",
      serviceKey: "service",
      value,
    });
  },
);

test("incomplete rating configuration cannot become a Clear or default increment", () => {
  expect(getConfiguredRatingOperation(undefined)).toEqual({
    error: "Choose a rating service.",
  });
  expect(
    getConfiguredRatingOperation({ type: "set", serviceKey: "service" }),
  ).toEqual({ error: "Choose a rating value." });
  expect(
    getConfiguredRatingOperation({ type: "adjust", serviceKey: "service" }),
  ).toEqual({ error: "Choose an increment or decrement." });
});

test("absolute Like preserves unknown prior state rather than inventing Clear for Undo", () => {
  expect(
    getRatingChange(
      { type: "set", serviceKey: "like", value: true },
      undefined,
      services.like,
    ),
  ).toEqual({ value: true, previousValue: undefined });
});
test("count adjustments use the supplied current count and clamp at zero", () => {
  expect(
    getRatingChange(
      { type: "adjust", serviceKey: "count", delta: 1 },
      { count: 3 },
      services.count,
    ),
  ).toEqual({ value: 4, previousValue: 3 });
  expect(
    getRatingChange(
      { type: "adjust", serviceKey: "count", delta: -1 },
      { count: 0 },
      services.count,
    ),
  ).toEqual({ value: 0, previousValue: 0 });
});
test("an unknown count cannot be adjusted but a known unrated count means zero", () => {
  const operation = { type: "adjust", serviceKey: "count", delta: 1 } as const;
  expect(getRatingChange(operation, undefined, services.count)).toHaveProperty(
    "error",
  );
  expect(getRatingChange(operation, {}, services.count)).toEqual({
    value: 1,
    previousValue: 0,
  });
});
test.each([0, 6, 1.5, Infinity, NaN])(
  "rejects an invalid numerical value %s",
  (value) => {
    expect(isValidRatingValue(services.stars, value)).toBe(false);
  },
);
test("rejects count overflow and unsupported relative adjustments", () => {
  expect(
    getRatingChange(
      { type: "adjust", serviceKey: "count", delta: 1 },
      { count: Number.MAX_SAFE_INTEGER },
      services.count,
    ),
  ).toHaveProperty("error");
  expect(
    getRatingChange(
      { type: "adjust", serviceKey: "like", delta: 1 },
      {},
      services.like,
    ),
  ).toHaveProperty("error");
});
test("all rating kinds validate explicit values", () => {
  expect(isValidRatingValue(services.like, false)).toBe(true);
  expect(isValidRatingValue(services.like, null)).toBe(true);
  expect(isValidRatingValue(services.stars, 5)).toBe(true);
  expect(isValidRatingValue(services.count, null)).toBe(false);
  expect(isValidRatingValue(services.count, -1)).toBe(false);
});
