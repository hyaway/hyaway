// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export const MB_IN_BYTES = 1024 * 1024;
export const MIN_OPTIMIZE_SIZE_THRESHOLD_MB = 0;
export const MAX_OPTIMIZE_SIZE_THRESHOLD_MB = 20;
// Hydrus enables lossless WebP for quality values above 100.
export const LOSSLESS_WEBP_RENDER_QUALITY = 101;
export const VIEWER_OPTIMIZED_RENDER_QUALITY = LOSSLESS_WEBP_RENDER_QUALITY;
export const IMAGE_DETAIL_RENDER_QUALITY = LOSSLESS_WEBP_RENDER_QUALITY;
export const IMAGE_OPTIMIZE_BITMAP_THRESHOLD_BYTES = 32 * MB_IN_BYTES;
const MAX_WEBP_DIMENSION = 16383;
const MIN_CHECKPOINT_PIXEL_GAIN = 1.25;
const MAX_CHECKPOINT_ORIGINAL_PIXEL_RATIO = 0.8;

export const IMAGE_DETAIL_CHECKPOINTS = [16, 32, 64, 128, 256, 512].map(
  (sizeMB) => ({
    key: `bitmap-${sizeMB}`,
    maxBitmapBytes: sizeMB * MB_IN_BYTES,
  }),
);

export function shouldOptimizeImage(
  size: number | null | undefined,
  width: number | null | undefined,
  height: number | null | undefined,
  thresholdMB: number,
) {
  return (
    (size != null && size > thresholdMB * MB_IN_BYTES) ||
    (!!width &&
      !!height &&
      width > 0 &&
      height > 0 &&
      width * height * 4 > IMAGE_OPTIMIZE_BITMAP_THRESHOLD_BYTES)
  );
}

export function getImageDetailCheckpointDimensions(
  width: number | undefined,
  height: number | undefined,
  previewWidth: number | undefined,
  previewHeight: number | undefined,
  checkpoints: ReadonlyArray<{
    key: string;
    maxBitmapBytes: number;
  }> = IMAGE_DETAIL_CHECKPOINTS,
) {
  if (
    !width ||
    !height ||
    !previewWidth ||
    !previewHeight ||
    !Number.isFinite(width * height) ||
    width <= 0 ||
    height <= 0 ||
    width * height * 4 <= IMAGE_OPTIMIZE_BITMAP_THRESHOLD_BYTES
  )
    return [];
  let previousWidth = previewWidth;
  let previousHeight = previewHeight;
  return checkpoints.flatMap((checkpoint) => {
    const scale = Math.min(
      1,
      Math.sqrt(checkpoint.maxBitmapBytes / (width * height * 4)),
      MAX_WEBP_DIMENSION / Math.max(width, height),
    );
    const renderHeight = Math.max(1, Math.floor(height * scale));
    const renderWidth = Math.max(
      1,
      Math.min(
        Math.floor(width * scale),
        Math.floor(checkpoint.maxBitmapBytes / 4 / renderHeight),
      ),
    );
    if (
      renderWidth < previousWidth ||
      renderHeight < previousHeight ||
      renderWidth * renderHeight <
        previousWidth * previousHeight * MIN_CHECKPOINT_PIXEL_GAIN ||
      renderWidth * renderHeight >
        width * height * MAX_CHECKPOINT_ORIGINAL_PIXEL_RATIO
    )
      return [];
    previousWidth = renderWidth;
    previousHeight = renderHeight;
    return [{ key: checkpoint.key, width: renderWidth, height: renderHeight }];
  });
}

export function getContainedImageStyle(
  width: number | undefined,
  height: number | undefined,
) {
  if (!width || !height) return undefined;
  return {
    width: `min(${width}px, 100cqw, ${(width / height) * 100}cqh)`,
    height: `min(${height}px, 100cqh, ${(height / width) * 100}cqw)`,
  };
}

export function getOptimizedRenderDimensions(
  width: number | undefined,
  height: number | undefined,
  maxWidth: number,
  maxHeight: number,
) {
  if (
    !width ||
    !height ||
    width < 0 ||
    height < 0 ||
    maxWidth <= 0 ||
    maxHeight <= 0
  )
    return undefined;
  if (width <= maxWidth && height <= maxHeight) return undefined;

  const scale = Math.min(maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function normalizeOptimizeSizeThresholdMB(sizeMB: number) {
  const clamped = Math.min(
    MAX_OPTIMIZE_SIZE_THRESHOLD_MB,
    Math.max(MIN_OPTIMIZE_SIZE_THRESHOLD_MB, sizeMB),
  );

  return clamped <= 0.5 ? Math.round(clamped * 2) / 2 : Math.round(clamped);
}

export function sizeThresholdToSliderValue(sizeMB: number) {
  if (sizeMB <= 0) return 0;
  if (sizeMB <= 0.5) return 1;
  return Math.round(sizeMB) + 1;
}

export function sliderValueToSizeThreshold(value: number) {
  if (value <= 0) return 0;
  if (value === 1) return 0.5;
  return value - 1;
}

export function formatOptimizeSizeThresholdMB(sizeMB: number) {
  return sizeMB === 0 ? "Any size" : `${sizeMB} MB`;
}
