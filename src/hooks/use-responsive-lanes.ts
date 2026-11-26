// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useLayoutEffect, useRef, useState } from "react";
import {
  useGalleryExpandImages,
  useGalleryHorizontalGap,
  useGalleryMaxLanes,
  useGalleryMinLanes,
} from "@/stores/gallery-settings-store";

interface ResponsiveLanesState {
  /** Calculated item width in pixels */
  width: number;
  /** Number of lanes (columns). Returns 0 before initial measurement. */
  lanes: number;
  /** Distance between lane origins in the same measured layout, in pixels. */
  laneStride: number;
}

interface UseResponsiveLanesOptions {
  containerRef: React.RefObject<HTMLElement | null>;
  defaultWidth: number;
  itemCount: number;
  minLanes: number;
  maxLanes: number;
  expandImages: boolean;
  horizontalGap: number;
}

/**
 * Calculate responsive lane dimensions based on container width.
 *
 * ## Layout Shift Prevention
 * - Returns `lanes: 0` before initial measurement to signal loading state
 * - Performs synchronous measurement in useLayoutEffect before first paint
 * - Callers should show a skeleton/placeholder when `lanes === 0`
 *
 * ## Animation Stability
 * - Only triggers state updates when lanes or containerWidth actually change
 * - Width is floored to whole pixels to prevent sub-pixel jitter
 * - Tile width and lane stride use the same measured container width
 * - Pixel lane positions stay fixed until the debounced layout update
 */
function calculateLanes(
  containerWidth: number,
  defaultWidth: number,
  horizontalGap: number,
): number {
  return Math.max(
    1,
    Math.floor(containerWidth / (defaultWidth + horizontalGap)),
  );
}

export function useResponsiveLanes(
  options: UseResponsiveLanesOptions,
): ResponsiveLanesState {
  const {
    containerRef,
    defaultWidth,
    itemCount,
    minLanes,
    maxLanes,
    expandImages,
    horizontalGap,
  } = options;

  const [gridState, setGridState] = useState({
    width: defaultWidth,
    desiredLanes: 0,
    containerWidth: 0,
  });

  // Debounce timeout ref for resize observer
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLayoutEffect(() => {
    if (!containerRef.current) {
      return;
    }

    // Synchronous measurement before paint to avoid layout shift
    const initialWidth = containerRef.current.clientWidth;
    if (initialWidth > 0) {
      setGridState((prev) => {
        if (prev.containerWidth !== 0) return prev; // Already measured
        return {
          width: defaultWidth,
          desiredLanes: calculateLanes(
            initialWidth,
            defaultWidth,
            horizontalGap,
          ),
          containerWidth: initialWidth,
        };
      });
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const containerWidth = entry.contentRect.width;
      const calculatedLanes = calculateLanes(
        containerWidth,
        defaultWidth,
        horizontalGap,
      );

      // Clear any pending debounce
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }

      // Debounce resize updates to reduce layout thrashing during drag resize
      debounceRef.current = setTimeout(() => {
        // Only update state if lanes or containerWidth actually changed
        setGridState((prev) => {
          if (
            prev.desiredLanes === calculatedLanes &&
            prev.containerWidth === containerWidth
          ) {
            return prev;
          }
          return {
            width: defaultWidth,
            desiredLanes: calculatedLanes,
            containerWidth,
          };
        });
        debounceRef.current = null;
      }, 50);
    });

    observer.observe(containerRef.current);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      observer.disconnect();
    };
  }, [defaultWidth, containerRef, horizontalGap]);

  const { desiredLanes, containerWidth } = gridState;

  // Not measured yet - return lanes: 0 to signal caller should wait
  if (containerWidth === 0) {
    return {
      width: defaultWidth,
      lanes: 0,
      laneStride: defaultWidth + horizontalGap,
    };
  }

  // Apply min/max lanes constraints
  const constrainedLanes = Math.max(minLanes, Math.min(desiredLanes, maxLanes));

  // Clamp lanes based on item count - use exactly itemCount when fewer items than columns
  const lanes =
    itemCount < constrainedLanes ? Math.max(itemCount, 1) : constrainedLanes;

  // Check if minLanes forced more lanes than would naturally fit
  const minLanesForced = desiredLanes < minLanes;

  // Calculate width based on whether we're expanding or minLanes forced expansion
  // Round to prevent sub-pixel jitter during resize
  //
  // The positioning container extends one gap beyond the measured width so its
  // trailing slot gap stays outside the content, without affecting lane count.
  // - Expanded: subtract only the gaps between items, then divide among lanes
  // - Fixed: width = defaultWidth (items are their configured size, gap is implicit)
  const newWidth =
    expandImages || minLanesForced
      ? Math.floor((containerWidth - (lanes - 1) * horizontalGap) / lanes)
      : defaultWidth;

  const finalWidth = newWidth > 0 ? newWidth : defaultWidth;

  return {
    width: finalWidth,
    lanes,
    laneStride: (containerWidth + horizontalGap) / lanes,
  };
}

/**
 * Gallery-specific hook that uses gallery settings for responsive lanes.
 * Accepts optional overrides for values that should be deferred.
 */
export function useGalleryResponsiveLanes(
  containerRef: React.RefObject<HTMLElement | null>,
  defaultWidth: number,
  itemCount: number,
  overrides?: { horizontalGap?: number },
): ResponsiveLanesState {
  const minLanes = useGalleryMinLanes();
  const maxLanes = useGalleryMaxLanes();
  const expandImages = useGalleryExpandImages();
  const storeHorizontalGap = useGalleryHorizontalGap();

  return useResponsiveLanes({
    containerRef,
    defaultWidth,
    itemCount,
    minLanes,
    maxLanes,
    expandImages,
    horizontalGap: overrides?.horizontalGap ?? storeHorizontalGap,
  });
}
