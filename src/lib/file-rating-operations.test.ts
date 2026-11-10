// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  isValidRatingValue,
  resolveRatingOperation,
} from "./file-rating-operations";
import type {
  RatingCapabilities,
  RatingOperation,
  RatingTarget,
} from "./file-rating-operations";
import type {
  RatingServiceInfo,
  RatingValue,
  ServiceInfo,
} from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

const services = {
  favorite: {
    name: "Favourites",
    type_pretty: "like",
    type: ServiceType.RATING_LIKE,
    star_shape: "heart",
  },
  stars: {
    name: "Stars",
    type_pretty: "numerical",
    type: ServiceType.RATING_NUMERICAL,
    star_shape: "fat star",
    min_stars: 0,
    max_stars: 5,
  },
  positive: {
    name: "Positive stars",
    type_pretty: "numerical",
    type: ServiceType.RATING_NUMERICAL,
    star_shape: "fat star",
    min_stars: 1,
    max_stars: 5,
  },
  count: {
    name: "Count",
    type_pretty: "inc/dec",
    type: ServiceType.RATING_INC_DEC,
    star_shape: "incDecServiceIcon",
  },
} satisfies Record<string, RatingServiceInfo>;
const allowed: RatingCapabilities = {
  canEditRatings: true,
  services: { status: "success", byKey: services },
  readOnlyServiceKeys: new Set(),
  isPending: false,
};

describe("rating value validation", () => {
  it.each([
    ["favorite", true, true],
    ["favorite", false, true],
    ["favorite", null, true],
    ["favorite", 1, false],
    ["stars", 0, true],
    ["stars", 5, true],
    ["stars", null, true],
    ["stars", -1, false],
    ["stars", 6, false],
    ["stars", 1.5, false],
    ["stars", NaN, false],
    ["stars", Infinity, false],
    ["stars", true, false],
    ["positive", 0, false],
    ["positive", 1, true],
    ["count", 0, true],
    ["count", 4, true],
    ["count", null, false],
    ["count", false, false],
    ["count", -1, false],
    ["count", 1.5, false],
    ["count", Number.MAX_SAFE_INTEGER + 1, false],
  ] satisfies Array<[keyof typeof services, RatingValue, boolean]>)(
    "validates %s value %s as %s",
    (key, value, valid) => {
      expect(isValidRatingValue(services[key], value)).toBe(valid);
    },
  );
});

describe("resolveRatingOperation", () => {
  it.each([
    ["favorite", true, false],
    ["favorite", false, true],
    ["favorite", null, true],
    ["stars", 0, 4],
    ["stars", 5, null],
    ["stars", null, 2],
    ["count", 3, 0],
    ["count", 0, 4],
  ] satisfies Array<[string, RatingValue, RatingValue]>)(
    "resolves an explicit %s set to %s",
    (serviceKey, value, previousValue) => {
      expect(
        resolveRatingOperation(
          { type: "set", serviceKey, value },
          { file_id: 42, ratings: { [serviceKey]: previousValue } },
          allowed,
        ),
      ).toEqual({ status: "ready", value, previousValue });
    },
  );

  it.each([
    ["favorite", true],
    ["favorite", false],
    ["favorite", null],
    ["stars", 0],
    ["stars", 5],
    ["stars", null],
    ["count", 0],
    ["count", 3],
  ] satisfies Array<[string, RatingValue]>)(
    "never toggles a matching %s value %s",
    (serviceKey, value) => {
      expect(
        resolveRatingOperation(
          { type: "set", serviceKey, value },
          { file_id: 42, ratings: { [serviceKey]: value } },
          allowed,
        ),
      ).toEqual({ status: "unchanged" });
    },
  );

  it("distinguishes known unrated metadata from unknown ratings", () => {
    const operation: RatingOperation = {
      type: "set",
      serviceKey: "favorite",
      value: true,
    };
    expect(
      resolveRatingOperation(operation, { file_id: 42, ratings: {} }, allowed),
    ).toEqual({ status: "ready", value: true, previousValue: null });
    expect(resolveRatingOperation(operation, { file_id: 42 }, allowed)).toEqual(
      { status: "ready", value: true, previousValue: undefined },
    );
    expect(
      resolveRatingOperation(
        { type: "set", serviceKey: "count", value: 0 },
        { file_id: 42, ratings: {} },
        allowed,
      ),
    ).toEqual({ status: "unchanged" });
  });

  it.each([
    [1, 2, 3],
    [-1, 2, 1],
    [1, null, 1],
  ] satisfies Array<[1 | -1, number | null, number]>)(
    "resolves delta %s from %s to an absolute %s",
    (delta, previous, value) => {
      expect(
        resolveRatingOperation(
          { type: "adjust", serviceKey: "count", delta },
          { file_id: 42, ratings: { count: previous } },
          allowed,
        ),
      ).toEqual({ status: "ready", value, previousValue: previous ?? 0 });
    },
  );

  it("does not decrement below zero or guess an unknown count", () => {
    const operation: RatingOperation = {
      type: "adjust",
      serviceKey: "count",
      delta: -1,
    };
    expect(
      resolveRatingOperation(operation, { file_id: 42, ratings: {} }, allowed),
    ).toEqual({ status: "unchanged" });
    expect(
      resolveRatingOperation(operation, { file_id: 42 }, allowed),
    ).toMatchObject({ status: "unavailable", reason: "metadata-required" });
  });

  it.each([
    ["invalid-file", { file_id: 0 }, allowed],
    [
      "permissions-loading",
      { file_id: 42 },
      { ...allowed, canEditRatings: undefined },
    ],
    [
      "missing-permission",
      { file_id: 42 },
      { ...allowed, canEditRatings: false },
    ],
    [
      "services-loading",
      { file_id: 42 },
      { ...allowed, services: { status: "pending" } },
    ],
    [
      "services-failed",
      { file_id: 42 },
      { ...allowed, services: { status: "error" } },
    ],
    [
      "service-missing",
      { file_id: 42 },
      { ...allowed, services: { status: "success", byKey: {} } },
    ],
    [
      "read-only-service",
      { file_id: 42 },
      { ...allowed, readOnlyServiceKeys: new Set(["favorite"]) },
    ],
    ["pending", { file_id: 42 }, { ...allowed, isPending: true }],
    [
      "invalid-current-rating",
      { file_id: 42, ratings: { favorite: 3 } },
      allowed,
    ],
  ] satisfies Array<[string, RatingTarget, RatingCapabilities]>)(
    "reports %s explicitly",
    (reason, target, capabilities) => {
      expect(
        resolveRatingOperation(
          { type: "set", serviceKey: "favorite", value: true },
          target,
          capabilities,
        ),
      ).toMatchObject({
        status: "unavailable",
        reason,
        message: expect.any(String),
      });
    },
  );

  it("refuses unsupported services, values, adjustments, and unknown operation modes", () => {
    const tags = {
      name: "Tags",
      type_pretty: "tags",
      type: ServiceType.LOCAL_TAG_DOMAIN,
    } satisfies ServiceInfo;
    expect(
      resolveRatingOperation(
        { type: "set", serviceKey: "tags", value: true },
        { file_id: 42 },
        { ...allowed, services: { status: "success", byKey: { tags } } },
      ),
    ).toMatchObject({ status: "unavailable", reason: "unsupported-service" });
    expect(
      resolveRatingOperation(
        { type: "set", serviceKey: "stars", value: 6 },
        { file_id: 42 },
        allowed,
      ),
    ).toMatchObject({ status: "unavailable", reason: "invalid-rating" });
    expect(
      resolveRatingOperation(
        { type: "adjust", serviceKey: "stars", delta: 1 },
        { file_id: 42, ratings: {} },
        allowed,
      ),
    ).toMatchObject({
      status: "unavailable",
      reason: "unsupported-adjustment",
    });
    expect(
      resolveRatingOperation(
        { type: "set", serviceKey: " ", value: true },
        { file_id: 42 },
        allowed,
      ),
    ).toMatchObject({ status: "unavailable", reason: "service-required" });
    expect(
      resolveRatingOperation(
        // @ts-expect-error Unsupported persisted deltas must not become arbitrary increments.
        { type: "adjust", serviceKey: "count", delta: 2 },
        { file_id: 42, ratings: { count: 3 } },
        allowed,
      ),
    ).toMatchObject({ status: "unavailable", reason: "invalid-delta" });
    expect(() => {
      resolveRatingOperation(
        // @ts-expect-error Unsupported persisted modes must not inherit set semantics.
        { type: "toggle", serviceKey: "favorite" },
        { file_id: 42 },
        allowed,
      );
    }).toThrow("Unhandled rating operation.");
  });
});
