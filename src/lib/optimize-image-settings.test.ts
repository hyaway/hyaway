// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import {
  IMAGE_DETAIL_CHECKPOINTS,
  IMAGE_OPTIMIZE_BITMAP_THRESHOLD_BYTES,
  MB_IN_BYTES,
  getContainedImageStyle,
  getImageDetailCheckpointDimensions,
  getOptimizedRenderDimensions,
  shouldOptimizeImage,
} from "./optimize-image-settings";

test("uses strict encoded-size or decoded-bitmap eligibility independently", () => {
  expect(shouldOptimizeImage(1, 4096, 2048, 20)).toBe(false);
  expect(shouldOptimizeImage(1, 4096, 2049, 20)).toBe(true);
  expect(shouldOptimizeImage(null, 15000, 14335, 20)).toBe(true);
  expect(shouldOptimizeImage(100 * 1024 * 1024, 3200, 4000, 20)).toBe(true);
  expect(shouldOptimizeImage(0, 100, 80000, 20)).toBe(false);
  expect(IMAGE_OPTIMIZE_BITMAP_THRESHOLD_BYTES).toBe(32 * MB_IN_BYTES);
});

test.each([
  { width: 5000, height: 7680 },
  { width: 4050, height: 7500 },
  { width: 4820, height: 10192 },
  { width: 15000, height: 14335 },
  { width: 12031, height: 9866 },
  { width: 100000000, height: 1 },
])("bounds detail checkpoints for $width x $height", ({ width, height }) => {
  const checkpoints = getImageDetailCheckpointDimensions(width, height, 1, 1);
  expect(checkpoints.length).toBeGreaterThan(0);
  let previousPixels = 1;
  for (const checkpoint of checkpoints) {
    const policy = IMAGE_DETAIL_CHECKPOINTS.find(
      ({ key }) => key === checkpoint.key,
    );
    if (!policy) throw new Error("Unknown checkpoint");
    const pixels = checkpoint.width * checkpoint.height;
    expect(pixels * 4).toBeLessThanOrEqual(policy.maxBitmapBytes);
    expect(pixels).toBeGreaterThanOrEqual(previousPixels * 1.25);
    expect(pixels).toBeLessThanOrEqual(width * height * 0.8);
    expect(Math.max(checkpoint.width, checkpoint.height)).toBeLessThanOrEqual(
      16383,
    );
    previousPixels = pixels;
  }
});

test("omits ineligible, missing, and already-outgrown checkpoints", () => {
  expect(getImageDetailCheckpointDimensions(4000, 2000, 100, 100)).toEqual([]);
  expect(getImageDetailCheckpointDimensions(undefined, 4000, 100, 100)).toEqual(
    [],
  );
  expect(getImageDetailCheckpointDimensions(5000, 7680, 3000, 4608)).toEqual(
    [],
  );
});

test("provides the complete growing ladder for a huge bitmap", () => {
  expect(
    getImageDetailCheckpointDimensions(15000, 14335, 1507, 1440).map(
      ({ key }) => key,
    ),
  ).toEqual([16, 32, 64, 128, 256, 512].map((size) => `bitmap-${size}`));
});

test("admits 32-50 MiB originals and omits checkpoints too close to the original", () => {
  expect(
    getImageDetailCheckpointDimensions(3200, 4000, 1152, 1440).map(
      ({ key }) => key,
    ),
  ).toEqual(["bitmap-16", "bitmap-32"]);
  expect(
    getImageDetailCheckpointDimensions(5000, 7680, 938, 1440).map(
      ({ key }) => key,
    ),
  ).toEqual(["bitmap-16", "bitmap-32", "bitmap-64"]);
});

test("skips checkpoints smaller than a high-DPI preview or with marginal pixel gain", () => {
  expect(
    getImageDetailCheckpointDimensions(15000, 14335, 3014, 2880)[0].key,
  ).toBe("bitmap-64");
  expect(
    getImageDetailCheckpointDimensions(15000, 14335, 2000, 2000)[0].key,
  ).toBe("bitmap-32");
});

test("supports additional ordered checkpoints without introducing a download sequence", () => {
  expect(
    getImageDetailCheckpointDimensions(15000, 14335, 1507, 1440, [
      { key: "small", maxBitmapBytes: 20 * MB_IN_BYTES },
      { key: "large", maxBitmapBytes: 40 * MB_IN_BYTES },
    ]).map(({ key }) => key),
  ).toEqual(["small", "large"]);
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
