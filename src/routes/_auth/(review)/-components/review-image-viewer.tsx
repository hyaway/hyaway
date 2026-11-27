// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  IconArrowsMaximize,
  IconArrowsMinimize,
  IconPalette,
} from "@tabler/icons-react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { isImageProjectFile } from "@/lib/mime-utils";
import {
  RenderFormat,
  useFullFileIdUrl,
  useImageDetailCheckpoints,
  useImagePreviewUrl,
  useRenderFileIdUrl,
} from "@/hooks/use-url-with-api-key";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import { useFillCanvasBackground } from "@/stores/file-viewer-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { shouldIgnoreKeyboardEvent } from "@/lib/keyboard-utils";
import { getContainedImageStyle } from "@/lib/optimize-image-settings";
import { useProgressiveImageSource } from "@/hooks/use-progressive-image-source";
import { useImageBackgroundCycle } from "@/hooks/use-image-background-cycle";
import { useDelayedBlurhashReveal } from "@/hooks/use-delayed-blurhash-reveal";
import { BlurhashCanvas } from "@/components/blurhash-canvas";
import { ImageDetailLoadingIndicator } from "@/components/file-detail/viewers/image-detail-loading-indicator";
import { Toggle } from "@/components/ui-primitives/toggle";
import type { ReactNode, Ref } from "react";

// Tolerance for matching fit scale (±2%)
const SCALE_TOLERANCE = 0.02;
// Max zoom bound
const MAX_ZOOM = 4.0;
// Scroll wheel zoom sensitivity
const WHEEL_ZOOM_STEP = 0.001;
// Minimum visible size for the image (prevents pinching it into near-zero pixels)
const MIN_IMAGE_DIMENSION_PX = 48;
// Ignore degenerate pinch samples; prevents huge jumps when two pointers briefly
// report the same position (distance ~ 0) during fast pinches.
const MIN_PINCH_DISTANCE_PX = 16;
// Only allow panning when there is meaningful room to pan.
// This avoids jitter and accidental micro-pans when near fit.
const PAN_ENABLE_THRESHOLD_PX = 40;

interface ReviewImageViewerProps {
  fileId: number;
  mime: string;
  width: number | null;
  height: number | null;
  size: number | null;
  numFrames?: number | null;
  blurhash: string | null;
  onLoad: () => void;
  onError: () => void;
  /** Whether this is the top (active) card */
  isTop?: boolean;
  /** Keep the outgoing image's visual geometry until its card unmounts. */
  isExiting?: boolean;
  contentRef?: Ref<HTMLDivElement>;
  background?: ReturnType<typeof useImageBackgroundCycle>;
  quickActions?: ReactNode;
}

export function ReviewImageViewer({
  fileId,
  mime,
  width: metadataWidth,
  height: metadataHeight,
  numFrames,
  blurhash,
  onLoad,
  onError,
  isTop = false,
  isExiting = false,
  contentRef,
  background,
  quickActions,
}: ReviewImageViewerProps) {
  const fillCanvasBackground = useFillCanvasBackground();
  const immersiveMode = useReviewImmersiveMode();
  const { setImmersiveMode } = useReviewSettingsActions();

  // Image background with local override capability
  const localBackground = useImageBackgroundCycle();
  const { imageBackground, cycleImageBackground } =
    background ?? localBackground;

  const imageProjectFile = isImageProjectFile(mime);

  // Compute average color from blurhash for backgrounds
  const averageColor = useMemo(
    () => getAverageColorFromBlurhash(blurhash ?? undefined),
    [blurhash],
  );

  const projectFileFullDimensions =
    imageProjectFile && metadataWidth && metadataHeight
      ? { width: metadataWidth, height: metadataHeight }
      : undefined;
  const fullUrl = useFullFileIdUrl(fileId);
  const projectUrl = useRenderFileIdUrl(fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: 95,
    ...projectFileFullDimensions,
  });
  const preview = useImagePreviewUrl(fileId, {
    mime,
    width: metadataWidth ?? 0,
    height: metadataHeight ?? 0,
    num_frames: numFrames ?? null,
  });
  const originalSource = imageProjectFile ? projectUrl : fullUrl;
  const optimizedSource = preview.deferOriginal ? preview : undefined;
  const checkpoints = useImageDetailCheckpoints(
    fileId,
    metadataWidth ?? undefined,
    metadataHeight ?? undefined,
    optimizedSource,
  );
  const imageSource = useProgressiveImageSource({
    fileId,
    originalUrl: originalSource.url,
    width: metadataWidth ?? undefined,
    height: metadataHeight ?? undefined,
    optimizedImage: optimizedSource,
    checkpoints,
    enabled: isTop,
    onOriginalLoad: originalSource.onLoad,
    onOriginalError: originalSource.onError,
  });
  const fileUrl = imageSource.url;
  const media = imageSource;
  const sourceRef = useRef(fileUrl);
  useLayoutEffect(() => {
    sourceRef.current = fileUrl;
  }, [fileUrl]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const loaded = loadedUrl === fileUrl || imageSource.decodedReady;
  const blurhashReveal = useDelayedBlurhashReveal({
    timelineKey: `review-image:${fileId}:${fileUrl}`,
    active: (!loaded || failedUrl === fileUrl) && !!blurhash,
    immediate: failedUrl === fileUrl,
    pulse: failedUrl !== fileUrl,
  });
  const [loadedNaturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const metadataDimensions = useMemo(
    () =>
      metadataWidth && metadataHeight
        ? { width: metadataWidth, height: metadataHeight }
        : undefined,
    [metadataWidth, metadataHeight],
  );
  const naturalSize = metadataDimensions ?? loadedNaturalSize;
  const containedStyle = getContainedImageStyle(
    naturalSize.width,
    naturalSize.height,
  );
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });

  // Track if user is actively zooming (for showing indicator)
  const [isZooming, setIsZooming] = useState(false);
  const zoomTimeoutRef = useRef<ReturnType<typeof setTimeout>>(null);

  // Zoom state: "fit" follows fitScale, number is explicit scale
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");

  // Avoid rerendering at raw wheel/pinch event frequency by batching zoomMode updates.
  const pendingZoomModeRef = useRef<number | null>(null);
  const zoomModeRafRef = useRef<number | null>(null);
  const scheduleZoomMode = useCallback((nextScale: number) => {
    pendingZoomModeRef.current = nextScale;
    if (zoomModeRafRef.current != null) return;

    zoomModeRafRef.current = requestAnimationFrame(() => {
      zoomModeRafRef.current = null;
      const pending = pendingZoomModeRef.current;
      pendingZoomModeRef.current = null;
      if (pending == null) return;
      setZoomMode(pending);
    });
  }, []);

  useEffect(() => {
    return () => {
      if (zoomModeRafRef.current != null) {
        cancelAnimationFrame(zoomModeRafRef.current);
      }
    };
  }, []);

  // Framer Motion values for pan and zoom
  const dragX = useMotionValue(0);
  const dragY = useMotionValue(0);
  const scaleMotion = useMotionValue(1);
  const settleZoomDetailRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  // Double-tap / double-click detection for zoom toggle
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
    null,
  );
  const lastMouseClickRef = useRef<{
    time: number;
    x: number;
    y: number;
  } | null>(null);
  const activeMousePressRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  // Pointer-based pinch zoom state (more reliable than TouchEvent + preventDefault)
  const activeTouchPointersRef = useRef(
    new Map<number, { x: number; y: number }>(),
  );
  const isPinchingRef = useRef(false);
  const [isPinching, setIsPinching] = useState(false);
  const pinchStateRef = useRef<{
    initialDistance: number;
    initialScale: number;
  } | null>(null);

  // Calculate fit scale
  const fitScale = useMemo(() => {
    if (
      naturalSize.width === 0 ||
      naturalSize.height === 0 ||
      containerSize.width === 0 ||
      containerSize.height === 0
    ) {
      return 1;
    }
    const scaleX = containerSize.width / naturalSize.width;
    const scaleY = containerSize.height / naturalSize.height;
    return Math.min(scaleX, scaleY, 1);
  }, [naturalSize, containerSize]);

  // Actual zoom scale
  const zoomScale = zoomMode === "fit" ? fitScale : zoomMode;

  // Sync motion value with computed scale
  useLayoutEffect(() => {
    if (!isExiting) scaleMotion.set(zoomScale);
  }, [zoomScale, scaleMotion, isExiting]);

  // Derived motion values for image dimensions
  const scaledWidth = useTransform(scaleMotion, (s) => naturalSize.width * s);
  const scaledHeight = useTransform(scaleMotion, (s) => naturalSize.height * s);

  // Min zoom: fit scale, with a hard minimum visible size so the image can't
  // be pinched into (almost) nothing.
  const minZoom = useMemo(() => {
    if (naturalSize.width === 0 || naturalSize.height === 0) return fitScale;

    // Don't force upscaling for small images.
    const minScaleForPixels = Math.min(
      1,
      Math.max(
        MIN_IMAGE_DIMENSION_PX / naturalSize.width,
        MIN_IMAGE_DIMENSION_PX / naturalSize.height,
      ),
    );

    return Math.max(fitScale, minScaleForPixels);
  }, [fitScale, naturalSize]);

  // Very tall images can have a fit scale smaller than the minimum pixel clamp.
  // In that case, allow fit to be smaller so the full image is visible.
  const canFitBelowMinZoom = fitScale < minZoom;

  // Check if at fit scale
  const isAtFit = zoomScale === fitScale;
  const scheduleZoomDetail = useCallback(() => {
    const scale = scaleMotion.get();
    imageSource.scheduleDetail(scale, scale !== fitScale);
  }, [scaleMotion, fitScale, imageSource.scheduleDetail]);
  useEffect(() => {
    if (!isTop) return;
    if (settleZoomDetailRef.current)
      imageSource.scheduleDetail(zoomScale, !isAtFit);
    else if (!isAtFit) imageSource.requestDetail(zoomScale, true);
    else imageSource.cancelScheduledDetail();
  }, [
    isTop,
    isAtFit,
    zoomScale,
    imageSource.requestDetail,
    imageSource.scheduleDetail,
    imageSource.cancelScheduledDetail,
  ]);

  const dragConstraints = useMemo(() => {
    if (
      (!isTop && !isExiting) ||
      naturalSize.width === 0 ||
      naturalSize.height === 0 ||
      containerSize.width === 0 ||
      containerSize.height === 0
    ) {
      return { left: 0, right: 0, top: 0, bottom: 0 };
    }

    const imgWidth = naturalSize.width * zoomScale;
    const imgHeight = naturalSize.height * zoomScale;

    // Only allow panning when the image is larger than the container.
    // Allowing pan when smaller causes drift/jitter near "fit".
    const maxPanXRaw = Math.max(0, (imgWidth - containerSize.width) / 2);
    const maxPanYRaw = Math.max(0, (imgHeight - containerSize.height) / 2);
    const maxPanX = maxPanXRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanXRaw;
    const maxPanY = maxPanYRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanYRaw;

    return {
      left: -maxPanX,
      right: maxPanX,
      top: -maxPanY,
      bottom: maxPanY,
    };
  }, [isTop, isExiting, naturalSize, containerSize, zoomScale]);

  // Track container size
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      setContainerSize({
        width: container.clientWidth,
        height: container.clientHeight,
      });
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, []);

  // Retiring cards stop interacting without resetting their visible geometry.
  useLayoutEffect(() => {
    if (!isTop) {
      if (zoomModeRafRef.current !== null) {
        cancelAnimationFrame(zoomModeRafRef.current);
        zoomModeRafRef.current = null;
      }
      pendingZoomModeRef.current = null;
      scaleMotion.stop();
      dragX.stop();
      dragY.stop();
      if (!isExiting) {
        setZoomMode("fit");
        dragX.set(0);
        dragY.set(0);
      }
    }
  }, [isTop, isExiting, scaleMotion, dragX, dragY]);

  // Keyboard shortcuts for background (B) and original detail (O)
  useEffect(() => {
    if (!isTop) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (shouldIgnoreKeyboardEvent(e, { checkOverlays: true })) return;

      switch (e.key.toLowerCase()) {
        case "b":
          e.preventDefault();
          cycleImageBackground();
          break;
        case "o":
          e.preventDefault();
          settleZoomDetailRef.current = false;
          imageSource.requestOriginal();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTop, cycleImageBackground, imageSource.requestOriginal]);

  const handleLoad = () => {
    const image = imageRef.current;
    if (!image) return;
    setNaturalSize({ width: image.naturalWidth, height: image.naturalHeight });
    media.onLoad();
    const finish = () => {
      if (imageRef.current !== image || sourceRef.current !== fileUrl) return;
      setFailedUrl(null);
      setLoadedUrl(fileUrl);
      onLoad();
    };
    if (imageSource.isOptimized && typeof image.decode === "function") {
      void image.decode().then(finish, () => {
        if (imageRef.current !== image || sourceRef.current !== fileUrl) return;
        handleError();
      });
    } else finish();
  };

  const handleError = () => {
    setFailedUrl(fileUrl);
    media.onError();
    if (imageSource.isOptimized) {
      if (isTop)
        toast.error("Could not load optimized image", {
          action: {
            label: "Load original",
            onClick: imageSource.requestOriginal,
          },
        });
    } else onError();
  };

  // Show zoom indicator briefly
  const showZoomIndicator = useCallback(() => {
    setIsZooming(true);
    if (zoomTimeoutRef.current) {
      clearTimeout(zoomTimeoutRef.current);
    }
    zoomTimeoutRef.current = setTimeout(() => {
      setIsZooming(false);
    }, 1000);
  }, []);

  // Prevent setState after unmount
  useEffect(() => {
    return () => {
      if (zoomTimeoutRef.current) {
        clearTimeout(zoomTimeoutRef.current);
      }
    };
  }, []);

  const smoothCenterImage = useCallback(() => {
    dragX.stop();
    dragY.stop();
    animate(dragX, 0, { type: "tween", duration: 0.12, ease: "easeOut" });
    animate(dragY, 0, { type: "tween", duration: 0.12, ease: "easeOut" });
    setIsDragging(false);
  }, [dragX, dragY]);

  // Keep image centered whenever we return to fit mode
  useEffect(() => {
    if (zoomMode === "fit") {
      smoothCenterImage();
    }
  }, [zoomMode, smoothCenterImage]);

  // If the container/image geometry changes (resize, mode switch) we may end up
  // with a numeric zoomMode that is now outside the new valid range.
  // Clamp scale deterministically to keep the image visible and within bounds.
  useEffect(() => {
    if (!isTop) return;
    if (isDragging || isPinching) return;
    if (zoomMode === "fit") return;
    if (naturalSize.width === 0 || naturalSize.height === 0) return;
    if (containerSize.width === 0 || containerSize.height === 0) return;

    const currentScale = scaleMotion.get();
    const shouldClampUp = currentScale < minZoom * (1 - SCALE_TOLERANCE);
    const shouldClampDown = currentScale > MAX_ZOOM + SCALE_TOLERANCE;
    if (!shouldClampUp && !shouldClampDown) return;

    const nextScale = shouldClampUp
      ? minZoom
      : Math.min(MAX_ZOOM, Math.max(minZoom, currentScale));
    const snapsToFit =
      Math.abs(nextScale - fitScale) <= fitScale * SCALE_TOLERANCE;

    dragX.stop();
    dragY.stop();
    scaleMotion.set(snapsToFit ? fitScale : nextScale);

    if (snapsToFit) {
      setZoomMode("fit");
      dragX.set(0);
      dragY.set(0);
      showZoomIndicator();
      return;
    }

    scheduleZoomMode(nextScale);

    const snappedWidth = naturalSize.width * nextScale;
    const snappedHeight = naturalSize.height * nextScale;

    const EPSILON_PX = 0.5;
    const maxPanXRaw = Math.max(0, (snappedWidth - containerSize.width) / 2);
    const maxPanYRaw = Math.max(0, (snappedHeight - containerSize.height) / 2);
    const maxPanX = maxPanXRaw <= EPSILON_PX ? 0 : maxPanXRaw;
    const maxPanY = maxPanYRaw <= EPSILON_PX ? 0 : maxPanYRaw;

    dragX.set(Math.max(-maxPanX, Math.min(maxPanX, dragX.get())));
    dragY.set(Math.max(-maxPanY, Math.min(maxPanY, dragY.get())));
    showZoomIndicator();
  }, [
    isTop,
    isDragging,
    isPinching,
    zoomMode,
    naturalSize.width,
    naturalSize.height,
    containerSize.width,
    containerSize.height,
    minZoom,
    fitScale,
    dragX,
    dragY,
    scaleMotion,
    scheduleZoomMode,
    showZoomIndicator,
  ]);

  // Clamp pan whenever bounds change (e.g. resize, zoom changes, mode switches).
  // This keeps the image from being left out-of-bounds, which can otherwise cause
  // jumpy corrections when the next interaction occurs.
  useEffect(() => {
    if (!isTop) return;
    if (isDragging || isPinching) return;

    const maxPanXRaw = Math.max(
      0,
      (naturalSize.width * zoomScale - containerSize.width) / 2,
    );
    const maxPanYRaw = Math.max(
      0,
      (naturalSize.height * zoomScale - containerSize.height) / 2,
    );
    const maxPanX = maxPanXRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanXRaw;
    const maxPanY = maxPanYRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanYRaw;

    dragX.stop();
    dragY.stop();
    dragX.set(Math.max(-maxPanX, Math.min(maxPanX, dragX.get())));
    dragY.set(Math.max(-maxPanY, Math.min(maxPanY, dragY.get())));
  }, [
    isTop,
    isDragging,
    isPinching,
    naturalSize.width,
    naturalSize.height,
    containerSize.width,
    containerSize.height,
    zoomScale,
    dragX,
    dragY,
  ]);

  // Adjust zoom with anchor point
  // skipDragUpdate: when true, only changes scale without moving the image (used during drag)
  const adjustZoom = useCallback(
    (
      delta: number,
      anchorX: number,
      anchorY: number,
      skipDragUpdate = false,
      allowSnapToOne = false,
    ) => {
      const container = containerRef.current;
      if (!container || naturalSize.width === 0) return;

      const containerRect = container.getBoundingClientRect();
      const currentScale = scaleMotion.get();

      // Calculate current image bounds in container space
      const currentWidth = naturalSize.width * currentScale;
      const currentHeight = naturalSize.height * currentScale;
      const currentDragX = dragX.get();
      const currentDragY = dragY.get();

      const imgCenterX = containerRect.width / 2 + currentDragX;
      const imgCenterY = containerRect.height / 2 + currentDragY;

      const imgLeft = imgCenterX - currentWidth / 2;
      const imgRight = imgCenterX + currentWidth / 2;
      const imgTop = imgCenterY - currentHeight / 2;
      const imgBottom = imgCenterY + currentHeight / 2;

      // Clamp anchor to image bounds (handles cursor outside image when zooming out)
      const clampedAnchorX = Math.max(imgLeft, Math.min(imgRight, anchorX));
      const clampedAnchorY = Math.max(imgTop, Math.min(imgBottom, anchorY));
      let newScale = Math.max(
        minZoom,
        Math.min(MAX_ZOOM, currentScale + delta),
      );

      if (newScale === currentScale) return;

      // If we hit minimum zoom (zooming out), snap to the minimum.
      // Avoid spring-centering from an out-of-bounds pan, which can make the
      // image appear to "disappear" and then fly back in.
      if (delta < 0 && newScale <= minZoom * (1 + SCALE_TOLERANCE)) {
        const snapsToFit =
          canFitBelowMinZoom ||
          Math.abs(minZoom - fitScale) <= fitScale * SCALE_TOLERANCE;

        dragX.stop();
        dragY.stop();

        if (snapsToFit) {
          scaleMotion.set(fitScale);
          setZoomMode("fit");
          dragX.set(0);
          dragY.set(0);
        } else {
          // When minZoom > fitScale (e.g. due to a minimum pixel size), clamp to
          // minZoom without switching to fit mode.
          scaleMotion.set(minZoom);
          setZoomMode(minZoom);

          const snappedWidth = naturalSize.width * minZoom;
          const snappedHeight = naturalSize.height * minZoom;
          const maxPanXRaw = Math.max(
            0,
            (snappedWidth - containerRect.width) / 2,
          );
          const maxPanYRaw = Math.max(
            0,
            (snappedHeight - containerRect.height) / 2,
          );
          const maxPanX =
            maxPanXRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanXRaw;
          const maxPanY =
            maxPanYRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanYRaw;

          dragX.set(Math.max(-maxPanX, Math.min(maxPanX, currentDragX)));
          dragY.set(Math.max(-maxPanY, Math.min(maxPanY, currentDragY)));
        }

        showZoomIndicator();
        return;
      }

      if (allowSnapToOne) {
        // Snap to 1x when crossing through it
        const crossingToOneFromBelow =
          delta > 0 && currentScale < 1.0 && newScale >= 1.0 - SCALE_TOLERANCE;
        const crossingToOneFromAbove =
          delta < 0 && currentScale > 1.0 && newScale <= 1.0 + SCALE_TOLERANCE;
        if (crossingToOneFromBelow || crossingToOneFromAbove) {
          newScale = 1.0;
        }
      }

      scaleMotion.set(newScale);
      scheduleZoomMode(newScale);
      showZoomIndicator();

      // Get new image dimensions
      const newWidth = naturalSize.width * newScale;
      const newHeight = naturalSize.height * newScale;

      // Calculate max pan bounds
      const maxPanXRaw = Math.max(0, (newWidth - containerRect.width) / 2);
      const maxPanYRaw = Math.max(0, (newHeight - containerRect.height) / 2);
      const maxPanX = maxPanXRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanXRaw;
      const maxPanY = maxPanYRaw <= PAN_ENABLE_THRESHOLD_PX ? 0 : maxPanYRaw;

      let newDragX = 0;
      let newDragY = 0;

      // If user is actively dragging, just clamp current drag to new bounds
      if (skipDragUpdate) {
        newDragX = Math.max(-maxPanX, Math.min(maxPanX, currentDragX));
        newDragY = Math.max(-maxPanY, Math.min(maxPanY, currentDragY));
        dragX.set(newDragX);
        dragY.set(newDragY);
        return;
      }

      // Only do anchor-based positioning if there's room to pan
      if (maxPanX > 0 || maxPanY > 0) {
        const anchorFromCenterX = clampedAnchorX - containerRect.width / 2;
        const anchorFromCenterY = clampedAnchorY - containerRect.height / 2;

        const imagePointX = anchorFromCenterX - currentDragX;
        const imagePointY = anchorFromCenterY - currentDragY;

        const scaleFactor = newScale / currentScale;

        const newImagePointX = imagePointX * scaleFactor;
        const newImagePointY = imagePointY * scaleFactor;

        newDragX = anchorFromCenterX - newImagePointX;
        newDragY = anchorFromCenterY - newImagePointY;

        newDragX = Math.max(-maxPanX, Math.min(maxPanX, newDragX));
        newDragY = Math.max(-maxPanY, Math.min(maxPanY, newDragY));
      }

      dragX.set(newDragX);
      dragY.set(newDragY);
    },
    [
      minZoom,
      fitScale,
      canFitBelowMinZoom,
      naturalSize,
      dragX,
      dragY,
      scaleMotion,
      showZoomIndicator,
      smoothCenterImage,
      scheduleZoomMode,
    ],
  );

  // Wheel zoom handler for image (cursor anchor)
  // When dragging, skip drag position update so image stays "grabbed"
  // Attached via useEffect with { passive: false } so preventDefault() works.
  const handleImageWheel = useCallback(
    (e: WheelEvent) => {
      if (!isTop) return;

      e.preventDefault();
      e.stopPropagation();
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const currentScale = scaleMotion.get();
      const factor = Math.pow(1.1, -e.deltaY * WHEEL_ZOOM_STEP * 10);
      const delta = currentScale * factor - currentScale;

      const anchorX = e.clientX - rect.left;
      const anchorY = e.clientY - rect.top;

      // Skip drag update when actively dragging so image stays "grabbed"
      settleZoomDetailRef.current = true;
      adjustZoom(delta, anchorX, anchorY, isDragging);
      if (scaleMotion.get() !== currentScale) scheduleZoomDetail();
    },
    [isTop, scaleMotion, adjustZoom, isDragging, scheduleZoomDetail],
  );

  // Wheel zoom handler for container (closest edge anchor)
  const handleContainerWheel = useCallback(
    (e: WheelEvent) => {
      if (!isTop) return;

      e.preventDefault();
      const containerRect = containerRef.current?.getBoundingClientRect();
      const imageRect = imageRef.current?.getBoundingClientRect();
      if (!containerRect || !imageRect) return;

      const currentScale = scaleMotion.get();
      const factor = Math.pow(1.1, -e.deltaY * WHEEL_ZOOM_STEP * 10);
      const delta = currentScale * factor - currentScale;

      const cursorX = e.clientX - containerRect.left;
      const cursorY = e.clientY - containerRect.top;

      const imgLeft = imageRect.left - containerRect.left;
      const imgRight = imageRect.right - containerRect.left;
      const imgTop = imageRect.top - containerRect.top;
      const imgBottom = imageRect.bottom - containerRect.top;

      const anchorX = Math.max(imgLeft, Math.min(imgRight, cursorX));
      const anchorY = Math.max(imgTop, Math.min(imgBottom, cursorY));

      settleZoomDetailRef.current = true;
      adjustZoom(delta, anchorX, anchorY);
      if (scaleMotion.get() !== currentScale) scheduleZoomDetail();
    },
    [isTop, scaleMotion, adjustZoom, scheduleZoomDetail],
  );

  // Attach wheel handlers with { passive: false } so preventDefault() works.
  // React registers wheel listeners as passive by default.
  useEffect(() => {
    const container = containerRef.current;
    const image = imageRef.current;
    if (!container) return;

    container.addEventListener("wheel", handleContainerWheel, {
      passive: false,
    });
    image?.addEventListener("wheel", handleImageWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleContainerWheel);
      image?.removeEventListener("wheel", handleImageWheel);
    };
  }, [handleContainerWheel, handleImageWheel]);

  const setPinching = useCallback((pinching: boolean) => {
    if (isPinchingRef.current === pinching) return;
    isPinchingRef.current = pinching;
    setIsPinching(pinching);
    if (!pinching) {
      pinchStateRef.current = null;
    }
  }, []);

  // Clear any retained pointer state when this card is no longer active.
  useEffect(() => {
    if (isTop) return;
    activeTouchPointersRef.current.clear();
    activeMousePressRef.current = null;
    lastMouseClickRef.current = null;
    setPinching(false);
  }, [isTop, setPinching]);

  // Smart zoom toggle: if zoomed → fit, if at fit → zoom in (matching file detail viewer)
  const toggleSmartZoom = useCallback(() => {
    if (!isTop || naturalSize.width === 0) return;
    settleZoomDetailRef.current = false;

    const currentScale = scaleMotion.get();
    const isZoomedIn = currentScale > fitScale * (1 + SCALE_TOLERANCE);

    if (isZoomedIn) {
      // Zoomed in → return to fit
      setZoomMode("fit");
      imageSource.cancelScheduledDetail();
      smoothCenterImage();
    } else {
      const targetScale = Math.min(MAX_ZOOM, fitScale * 2);
      scaleMotion.set(targetScale);
      setZoomMode(targetScale);
      imageSource.requestDetail(targetScale, true);
      dragX.stop();
      dragY.stop();
      dragX.set(0);
      dragY.set(0);
    }
    showZoomIndicator();
  }, [
    isTop,
    naturalSize.width,
    scaleMotion,
    fitScale,
    smoothCenterImage,
    dragX,
    dragY,
    showZoomIndicator,
    imageSource.cancelScheduledDetail,
    imageSource.requestDetail,
  ]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (!isTop) return;

      // Track mouse/pen press without blocking propagation so touchpad
      // double-tap-and-hold drags reach ReviewSwipeCard cleanly; double-click
      // zoom is resolved on pointerup only when the press did not drag.
      if (e.pointerType !== "touch") {
        if (e.button !== 0) return;
        activeMousePressRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          moved: false,
        };
        return;
      }

      // With touch-action: none, the browser shouldn't scroll/zoom.
      // preventDefault here is still useful on some browsers.
      e.preventDefault();

      activeTouchPointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });

      if (activeTouchPointersRef.current.size >= 2) {
        setPinching(true);

        // Pinch baseline is initialized lazily (once) when we have a meaningful
        // separation between touch points. This avoids a fast-pinch edge case
        // where initialDistance is effectively 0 and causes a jump.
        if (!pinchStateRef.current) {
          const pointerIds = Array.from(activeTouchPointersRef.current.keys());
          pointerIds.sort((a, b) => a - b);
          const p1 = activeTouchPointersRef.current.get(pointerIds[0])!;
          const p2 = activeTouchPointersRef.current.get(pointerIds[1])!;
          const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          if (Number.isFinite(distance) && distance >= MIN_PINCH_DISTANCE_PX) {
            const initialScale = scaleMotion.get();
            pinchStateRef.current = {
              initialDistance: distance,
              initialScale: Math.max(fitScale, initialScale),
            };
          }
        }

        // Capture both pointers so we keep receiving move/up events even if
        // the browser would otherwise retarget them (or if a parent starts drag).
        const element = e.currentTarget as HTMLElement;
        activeTouchPointersRef.current.forEach((_, pointerId) => {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
          element.setPointerCapture?.(pointerId);
        });
        // Stop motion-driven dragging state; pinch should "win" over pan.
        setIsDragging(false);
      }
    },
    [fitScale, isTop, setPinching, scaleMotion],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isTop) return;
      if (e.pointerType !== "touch") {
        const press = activeMousePressRef.current;
        if (press && press.pointerId === e.pointerId && !press.moved) {
          if (
            Math.hypot(e.clientX - press.startX, e.clientY - press.startY) >= 6
          ) {
            press.moved = true;
            lastMouseClickRef.current = null;
          }
        }
        return;
      }
      if (!activeTouchPointersRef.current.has(e.pointerId)) return;

      e.preventDefault();

      activeTouchPointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
      });

      if (activeTouchPointersRef.current.size < 2) return;

      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return;

      // Deterministically select two touch pointers (stable by pointerId)
      const pointerIds = Array.from(activeTouchPointersRef.current.keys());
      pointerIds.sort((a, b) => a - b);
      const p1 = activeTouchPointersRef.current.get(pointerIds[0])!;
      const p2 = activeTouchPointersRef.current.get(pointerIds[1])!;

      const distance = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (!Number.isFinite(distance) || distance < MIN_PINCH_DISTANCE_PX)
        return;

      // Lazily initialize pinch baseline on the first meaningful sample.
      if (!pinchStateRef.current) {
        const initialScale = scaleMotion.get();
        pinchStateRef.current = {
          initialDistance: distance,
          initialScale: Math.max(fitScale, initialScale),
        };
        return;
      }

      const pinchState = pinchStateRef.current;
      if (pinchState.initialDistance <= 0) return;

      const centerX = (p1.x + p2.x) / 2 - containerRect.left;
      const centerY = (p1.y + p2.y) / 2 - containerRect.top;

      const currentScale = scaleMotion.get();

      const scaleRatio = distance / pinchState.initialDistance;
      if (!Number.isFinite(scaleRatio)) return;
      const newScale = Math.max(
        minZoom,
        Math.min(MAX_ZOOM, pinchState.initialScale * scaleRatio),
      );
      const delta = newScale - currentScale;

      if (Math.abs(delta) > 0.0005) {
        // Gestures should not snap to 1x
        settleZoomDetailRef.current = true;
        adjustZoom(delta, centerX, centerY, false, false);
        if (scaleMotion.get() !== currentScale) scheduleZoomDetail();
      }
    },
    [isTop, adjustZoom, minZoom, scaleMotion, scheduleZoomDetail],
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") {
        const press = activeMousePressRef.current;
        if (press?.pointerId === e.pointerId) {
          activeMousePressRef.current = null;
        }
        if (
          !isTop ||
          e.type === "pointercancel" ||
          !press ||
          press.pointerId !== e.pointerId ||
          press.moved
        ) {
          return;
        }
        if (
          Math.hypot(e.clientX - press.startX, e.clientY - press.startY) >= 6
        ) {
          lastMouseClickRef.current = null;
          return;
        }

        const now = Date.now();
        const prev = lastMouseClickRef.current;
        const maxDelayMs = 400;
        const maxDistance = 24;

        if (prev) {
          const dt = now - prev.time;
          const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);

          if (dt <= maxDelayMs && dist <= maxDistance) {
            lastMouseClickRef.current = null;
            toggleSmartZoom();
            return;
          }
        }

        lastMouseClickRef.current = { time: now, x: e.clientX, y: e.clientY };
        return;
      }

      activeTouchPointersRef.current.delete(e.pointerId);

      if (activeTouchPointersRef.current.size < 2) {
        setPinching(false);
      }

      // Touch double-tap detection (only when single finger lifts and not pinching)
      if (activeTouchPointersRef.current.size === 0 && !isPinchingRef.current) {
        const now = Date.now();
        const prev = lastTapRef.current;
        const maxDelayMs = 250;
        const maxDistance = 24;

        if (prev) {
          const dt = now - prev.time;
          const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);

          if (dt <= maxDelayMs && dist <= maxDistance) {
            lastTapRef.current = null;
            toggleSmartZoom();
            return;
          }
        }

        lastTapRef.current = {
          time: now,
          x: e.clientX,
          y: e.clientY,
        };
      }
    },
    [isTop, setPinching, toggleSmartZoom],
  );

  // Determine if zoomed (not at fit)
  const isZoomed = !isAtFit;

  // Cursor based on zoom state
  const getCursor = () => {
    if (isZoomed) {
      return isDragging ? "cursor-grabbing" : "cursor-grab";
    }
    return "";
  };

  // Container background (when fillCanvasBackground is enabled)
  const getContainerBackgroundClass = () => {
    if (!fillCanvasBackground) return "";
    switch (imageBackground) {
      case "checkerboard":
        return "bg-(image:--checkerboard-bg) bg-size-[20px_20px]";
      case "solid":
        return "bg-background";
      case "average":
        return ""; // Handled via inline style
      default:
        return "";
    }
  };

  const getContainerStyle = () => {
    if (fillCanvasBackground && imageBackground === "average" && averageColor) {
      return { backgroundColor: averageColor };
    }
    return {};
  };

  // Image background (when not using fill canvas)
  const getImageBackgroundClass = () => {
    if (!loaded || fillCanvasBackground) return "";
    switch (imageBackground) {
      case "checkerboard":
        return "bg-(image:--checkerboard-bg) bg-size-[20px_20px]";
      case "average":
        return ""; // Handled via inline style
      default:
        return "bg-background";
    }
  };

  const getImageStyle = () => {
    if (
      loaded &&
      imageBackground === "average" &&
      averageColor &&
      !fillCanvasBackground
    ) {
      return { backgroundColor: averageColor };
    }
    return {};
  };
  const hasScaledDimensions =
    (isTop || isExiting) &&
    naturalSize.width > 0 &&
    containerSize.width > 0 &&
    containerSize.height > 0;
  const imageDimensions = hasScaledDimensions
    ? {
        width: scaledWidth,
        height: scaledHeight,
        minWidth: scaledWidth,
        minHeight: scaledHeight,
        flexShrink: 0,
      }
    : {
        ...(containedStyle ?? { width: "auto", height: "auto" }),
        minWidth: "auto",
        minHeight: "auto",
      };
  return (
    <div
      ref={containerRef}
      data-review-image={fileId}
      data-pan-mode={isZoomed || undefined}
      className={cn(
        "@container-size relative isolate flex h-full w-full items-center justify-center overflow-hidden",
        getContainerBackgroundClass(),
        // Disable browser pinch zoom on the interactive surface.
        // (Also makes pointer-based pinch handling reliable.)
        isTop ? "touch-none" : "",
      )}
      style={getContainerStyle()}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
    >
      {/* Zoomed mode border overlay - above image */}
      {isZoomed && (
        <div className="ring-destructive/60 pointer-events-none absolute inset-0 z-20 ring-6 ring-inset" />
      )}

      <div
        ref={contentRef}
        data-review-content=""
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.img
          ref={imageRef}
          data-review-primary=""
          src={fileUrl}
          alt={`File ${fileId}`}
          decoding="async"
          fetchPriority={isTop ? "high" : "low"}
          draggable={false}
          drag={isTop && isZoomed && !isPinching}
          dragConstraints={dragConstraints}
          // Keep panning strictly constrained to the image bounds (no overscroll / spring-back).
          dragElastic={0}
          dragMomentum={false}
          onDragStart={() => {
            setIsDragging(true);
          }}
          onDragEnd={() => {
            setIsDragging(false);
          }}
          onLoad={handleLoad}
          onError={handleError}
          style={{
            x: isTop || isExiting ? dragX : 0,
            y: isTop || isExiting ? dragY : 0,
            ...getImageStyle(),
            ...imageDimensions,
          }}
          className={cn(
            "relative z-10",
            failedUrl === fileUrl && "invisible",
            getImageBackgroundClass(),
            isTop && getCursor(),
            // Motion dimensions must not be capped before batched zoom state commits.
            hasScaledDimensions
              ? "max-h-none! max-w-none!"
              : "max-h-full max-w-full object-contain",
            isTop && isZoomed && "touch-none select-none",
          )}
        />
        {(!loaded || failedUrl === fileUrl) && (
          <motion.div
            data-review-placeholder=""
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-1/2 left-1/2 z-0 -translate-x-1/2 -translate-y-1/2",
              !fillCanvasBackground &&
                imageBackground === "checkerboard" &&
                "bg-(image:--checkerboard-bg) bg-size-[20px_20px]",
              !fillCanvasBackground &&
                imageBackground === "solid" &&
                "bg-background",
            )}
            style={{
              x: isTop || isExiting ? dragX : 0,
              y: isTop || isExiting ? dragY : 0,
              ...(containedStyle
                ? imageDimensions
                : { width: "100%", height: "100%" }),
              ...(!fillCanvasBackground &&
              imageBackground === "average" &&
              averageColor
                ? { backgroundColor: averageColor }
                : undefined),
            }}
          >
            {blurhash && blurhashReveal.visible && (
              <BlurhashCanvas
                data-review-blurhash=""
                blurhash={blurhash}
                style={blurhashReveal.style}
                className={cn(
                  "block size-full object-fill select-none",
                  blurhashReveal.className,
                )}
              />
            )}
          </motion.div>
        )}
      </div>
      {failedUrl === fileUrl && (
        <div className="text-destructive pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          Preview unavailable
        </div>
      )}

      {isTop && imageSource.isDetailLoading && <ImageDetailLoadingIndicator />}

      {/* Zoom level indicator - positioned at lower third */}
      {isTop && isZooming && !isAtFit && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-1/3 items-end justify-center pb-8">
          <div className="bg-card/90 text-foreground rounded-md px-3 py-2 text-sm font-medium tabular-nums shadow-lg">
            {zoomScale.toFixed(2)}×
          </div>
        </div>
      )}

      {/* Bottom-left controls */}
      <div
        data-review-controls=""
        inert={!isTop || isExiting}
        className="absolute bottom-2 left-2 z-30 flex gap-1 inert:opacity-50 sm:bottom-3 sm:left-3"
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
      >
        {quickActions}
        {/* Background cycle toggle - always visible */}
        <Toggle
          size="sm"
          pressed={false}
          onPressedChange={cycleImageBackground}
          aria-label="Cycle background (B)"
          title="Cycle background (B)"
          variant="muted"
          className="bg-card/60"
        >
          <IconPalette aria-hidden="true" className="size-4" />
        </Toggle>

        {/* Theater mode toggle */}
        <Toggle
          size="sm"
          pressed={immersiveMode}
          onPressedChange={setImmersiveMode}
          aria-label="Theater mode (T)"
          title="Theater mode (T)"
          variant="muted"
          className="bg-card/60"
        >
          {immersiveMode ? (
            <IconArrowsMinimize aria-hidden="true" className="size-4" />
          ) : (
            <IconArrowsMaximize aria-hidden="true" className="size-4" />
          )}
        </Toggle>
      </div>
    </div>
  );
}
