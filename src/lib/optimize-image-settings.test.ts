// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  MASSIVE_IMAGE_BITMAP_BYTES,
  getContainedImageStyle,
  getImageDetailCheckpointDimensions,
  getOptimizedRenderDimensions,
  shouldOptimizeImage,
} from "./optimize-image-settings";

test("uses strict encoded-size or decoded-bitmap eligibility independently", () => {
  expect(shouldOptimizeImage(1, 5120, 2560, 20)).toBe(false);
  expect(shouldOptimizeImage(1, 5120, 2561, 20)).toBe(true);
  expect(shouldOptimizeImage(null, 15000, 14335, 20)).toBe(true);
  expect(shouldOptimizeImage(100 * 1024 * 1024, 3200, 4000, 20)).toBe(true);
  expect(shouldOptimizeImage(0, 100, 100000, 20)).toBe(false);
});

test.each([
  { width: 5000, height: 7680, expected: { width: 2500, height: 3840 } },
  { width: 4050, height: 7500, expected: { width: 2025, height: 3750 } },
  { width: 4820, height: 10192, expected: { width: 2410, height: 5096 } },
  { width: 15000, height: 14335 },
  { width: 12031, height: 9866 },
  { width: 100000000, height: 1 },
])(
  "bounds detail checkpoints for $width x $height",
  ({ width, height, expected }) => {
    const [checkpoint] = getImageDetailCheckpointDimensions(
      width,
      height,
      1,
      1,
    );
    expect(checkpoint).toBeDefined();
    expect(checkpoint.width * checkpoint.height * 4).toBeLessThanOrEqual(
      MASSIVE_IMAGE_BITMAP_BYTES,
    );
    expect(checkpoint.width).toBeLessThanOrEqual(Math.max(1, width * 0.5));
    expect(checkpoint.height).toBeLessThanOrEqual(Math.max(1, height * 0.5));
    expect(Math.max(checkpoint.width, checkpoint.height)).toBeLessThanOrEqual(
      16383,
    );
    if (expected) expect(checkpoint).toMatchObject(expected);
  },
);

test("omits non-massive, missing, and already-outgrown checkpoints", () => {
  expect(getImageDetailCheckpointDimensions(3200, 4000, 100, 100)).toEqual([]);
  expect(getImageDetailCheckpointDimensions(undefined, 4000, 100, 100)).toEqual(
    [],
  );
  expect(getImageDetailCheckpointDimensions(5000, 7680, 3000, 4608)).toEqual(
    [],
  );
});

test("supports additional ordered checkpoints without introducing a download sequence", () => {
  expect(
    getImageDetailCheckpointDimensions(15000, 14335, 1507, 1440, [
      { key: "quarter", scale: 0.25, maxBitmapBytes: 25 * 1024 * 1024 },
      { key: "half", scale: 0.5, maxBitmapBytes: MASSIVE_IMAGE_BITMAP_BYTES },
    ]).map(({ key }) => key),
  ).toEqual(["quarter", "half"]);
});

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
