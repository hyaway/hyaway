// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  getContainedImageStyle,
  getOptimizedRenderDimensions,
} from "./optimize-image-settings";

test("reserves an aspect-correct image box within both container axes", () => {
  expect(getContainedImageStyle(800, 1200)).toEqual({
    width: `min(800px, 100cqw, ${(800 / 1200) * 100}cqh)`,
    height: "min(1200px, 100cqh, 150cqw)",
  });
  expect(getContainedImageStyle(undefined, undefined)).toBeUndefined();
  expect(getContainedImageStyle(0, 1000)).toBeUndefined();
});

test.each([
  {
    width: 4000,
    height: 2000,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: { width: 1920, height: 960 },
  },
  {
    width: 2000,
    height: 4000,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: { width: 540, height: 1080 },
  },
  {
    width: 4000,
    height: 2000,
    maxWidth: 3840,
    maxHeight: 2160,
    expected: { width: 3840, height: 1920 },
  },
  {
    width: 100000,
    height: 1,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: { width: 1920, height: 1 },
  },
  {
    width: 800,
    height: 600,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: undefined,
  },
  {
    width: 1920,
    height: 1080,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: undefined,
  },
  {
    width: undefined,
    height: undefined,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: undefined,
  },
  {
    width: 0,
    height: 4000,
    maxWidth: 1920,
    maxHeight: 1080,
    expected: undefined,
  },
  { width: 4000, height: 2000, maxWidth: 0, maxHeight: 0, expected: undefined },
])(
  "fits $width x $height into $maxWidth x $maxHeight without upscaling",
  ({ width, height, maxWidth, maxHeight, expected }) => {
    expect(
      getOptimizedRenderDimensions(width, height, maxWidth, maxHeight),
    ).toEqual(expected);
  },
);
