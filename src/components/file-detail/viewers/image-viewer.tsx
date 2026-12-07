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
  IconMaximize,
  IconPalette,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
  useTransformEffect,
} from "react-zoom-pan-pinch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { shouldIgnoreKeyboardEvent } from "@/lib/keyboard-utils";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useProgressiveImageSource } from "@/hooks/use-progressive-image-source";
import { useFillCanvasBackground } from "@/stores/file-viewer-settings-store";
import { Toggle } from "@/components/ui-primitives/toggle";
import { viewerFixedHeight, viewerMinHeight } from "./style-constants";
import { ImageSwipeBackground } from "./image-swipe-preview";
import { ImageDetailLoadingIndicator } from "./image-detail-loading-indicator";
import { useOverlayControlsVisibility } from "./use-overlay-controls-visibility";
import {
  MediaSwipeBoundary,
  MediaSwipeCard,
  MediaSwipeContent,
  MediaSwipeTint,
  MediaSwipeUnderCard,
  useMediaSwipe,
  useMediaSwipeViewport,
} from "./media-swipe-card";
import type { ViewerMode } from "./use-viewer-mode";
import type {
  ImageDetailCheckpoint,
  OptimizedViewerImage,
} from "@/hooks/use-progressive-image-source";
import type { ImageSwipeNavigation } from "./use-image-swipe";
import type {
  ReactZoomPanPinchRef,
  ReactZoomPanPinchState,
} from "react-zoom-pan-pinch";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

const SCALE_TOLERANCE = 0.03;
const MAX_ZOOM = 4;
// Extra bottom pan clearance when zoomed in overlay modes so the bottom edge
// of the image can be scrolled clear of the floating controls bar (~58 px tall).
const OVERLAY_CONTROLS_BOTTOM_CLEARANCE = 72;
// Vertical pixel overflow over which bottom clearance ramps smoothly 0 -> 72 px.
const OVERLAY_BOTTOM_CLEARANCE_RAMP_PX = OVERLAY_CONTROLS_BOTTOM_CLEARANCE * 2;

function getOverlayBottomClearance(
  scale: number,
  overlayHeight: number,
  imageHeight: number,
): number {
  if (scale <= 0 || overlayHeight <= 0 || imageHeight <= 0) {
    return 0;
  }
  const overflowPx = imageHeight * scale - overlayHeight;
  if (overflowPx <= 0) return 0;

  const rampPx =
    imageHeight > overlayHeight
      ? Math.min(OVERLAY_BOTTOM_CLEARANCE_RAMP_PX, imageHeight - overlayHeight)
      : OVERLAY_BOTTOM_CLEARANCE_RAMP_PX;
  return OVERLAY_CONTROLS_BOTTOM_CLEARANCE * Math.min(1, overflowPx / rampPx);
}

function getOverlayMinPositionY(
  scale: number,
  overlayHeight: number,
  imageHeight: number,
): number | null {
  const bottomClearance = getOverlayBottomClearance(
    scale,
    overlayHeight,
    imageHeight,
  );
  if (bottomClearance <= 0) return null;
  return overlayHeight - imageHeight - bottomClearance / scale;
}

function stopTransformMotion(
  controls: Pick<ReactZoomPanPinchRef, "instance"> | null,
) {
  const instance = controls?.instance;
  if (!instance) return;

  // react-zoom-pan-pinch's animate(..., 0) updates state without cancelling
  // in-flight velocity/alignment frames or active touch gestures.
  if (instance.animationFrame !== null) {
    cancelAnimationFrame(instance.animationFrame);
  }
  instance.animationFrame = null;
  instance.isAnimating = false;
  instance.animation = null;
  instance.resizeAnimation = null;
  instance.isResizeAlignmentPending = false;
  instance.velocity = null;
  instance.velocityTime = null;
  instance.lastMousePosition = null;

  const resolve = instance.animationResolve;
  instance.animationResolve = null;
  resolve?.();

  if (instance.isPanning) {
    instance.isPanning = false;
    instance.startCoords = null;
    instance.panStartPosition = null;
    instance.unlockTextSelection();
  }

  if (instance.isPinching || instance.pinchStartScale !== null) {
    instance.isPinching = false;
    instance.distance = null;
    instance.lastDistance = null;
    instance.pinchStartDistance = null;
    instance.pinchStartScale = null;
    instance.pinchMidpoint = null;
    instance.pinchPreviousCenter = null;
  }
}

interface ImageViewerProps {
  fileUrl: string;
  fileId: number;
  blurhash?: string;
  width?: number;
  height?: number;
  optimizedImage?: OptimizedViewerImage;
  checkpoints?: ReadonlyArray<ImageDetailCheckpoint>;
  onLoad: () => void;
  onError: () => void;
  navigation?: ImageSwipeNavigation;
  children?: React.ReactNode;
  quickActions?: React.ReactNode | ((mode: ViewerMode) => React.ReactNode);
}

type ZoomIntent = "fit" | "1x" | "free";

export function ImageViewer(props: ImageViewerProps) {
  return (
    <MediaSwipeBoundary
      fileId={props.fileId}
      fileUrl={props.fileUrl}
      navigation={props.navigation}
      initialPreview={
        props.optimizedImage && props.width && props.height
          ? { fileId: props.fileId }
          : undefined
      }
    >
      <ImageViewerContent {...props} />
    </MediaSwipeBoundary>
  );
}

function ImageViewerContent({
  fileUrl,
  fileId,
  blurhash,
  width,
  height,
  optimizedImage,
  checkpoints,
  onLoad,
  onError,
  navigation,
  children,
  quickActions,
}: ImageViewerProps) {
  const {
    viewerMode,
    exitViewerMode: returnInline,
    toggleTheater,
    toggleFullscreen,
    swipe,
    navigation: contextNavigation,
    onReady,
    imageBackground: effectiveImageBackground,
    cycleImageBackground,
    activePreview,
    viewportStyle,
    inlineExpanded,
    setInlineExpanded,
  } = useMediaSwipe();
  navigation = contextNavigation ?? navigation;
  const usesMousePointer = useMediaQuery("(hover: hover) and (pointer: fine)");
  const [loadedSource, setLoadedSource] = useState<{
    fileId: number;
    fileUrl: string;
  } | null>(null);
  const [loadedNaturalSize, setImageNaturalSize] = useState({
    width: 0,
    height: 0,
  });
  const originalDimensions = useMemo(
    () => (width && height ? { width, height } : undefined),
    [width, height],
  );
  const progressiveImage = originalDimensions ? optimizedImage : undefined;
  const imageNaturalSize = originalDimensions ?? loadedNaturalSize;
  const [isAtFit, setIsAtFit] = useState(true);
  const [isAt1x, setIsAt1x] = useState(false);
  const [overlayScale, setOverlayScale] = useState(0);
  const [modeChangeToken, setModeChangeToken] = useState(0);
  const previousModeRef = useRef(viewerMode);
  const inlineRootRef = useRef<HTMLDivElement>(null);
  const overlayStageRef = useRef<HTMLDivElement>(null);
  const currentScaleRef = useRef(1);
  const currentPositionRef = useRef({ x: 0, y: 0 });
  const zoomIntentRef = useRef<ZoomIntent>("fit");
  const hasNotifiedLoadRef = useRef(false);
  const currentSourceRef = useRef({ fileId, fileUrl });
  currentSourceRef.current = { fileId, fileUrl };
  const isZoomingRef = useRef(false);
  const isPanningRef = useRef(false);
  const [isPanning, setIsPanning] = useState(false);
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);

  const isOverlayActive = viewerMode !== "inline";
  const overlayControlsRef = useRef<HTMLDivElement>(null);
  const overlayControlsVisibility = useOverlayControlsVisibility({
    isActive: isOverlayActive,
    isGestureActive: Boolean(swipe.session),
    controlsRef: overlayControlsRef,
  });
  const quickActionControls = useMemo(
    () =>
      typeof quickActions === "function"
        ? quickActions(viewerMode)
        : quickActions,
    [quickActions, viewerMode],
  );
  const isTheater = viewerMode === "theater";
  const isFullscreen = viewerMode === "fullscreen";
  const zoomFeedbackSource = `${fileId}:${swipe.key}:${modeChangeToken}:${fileUrl}`;
  const requestedZoomFeedbackRef = useRef<string | null>(null);
  const detailRequestModeRef = useRef<"settled" | "immediate" | "fit">(
    "immediate",
  );
  const requestZoomFeedback = useCallback(
    (settleDetail = false) => {
      requestedZoomFeedbackRef.current = zoomFeedbackSource;
      detailRequestModeRef.current = settleDetail ? "settled" : "immediate";
    },
    [zoomFeedbackSource],
  );
  const notifyOriginalLoad = useCallback(() => {
    if (hasNotifiedLoadRef.current) return;
    hasNotifiedLoadRef.current = true;
    onLoad();
  }, [onLoad]);
  const handleOriginalError = useCallback(() => {
    hasNotifiedLoadRef.current = false;
    onError();
  }, [onError]);
  const isActiveImage =
    swipe.isActiveCard(swipe.key) &&
    (!activePreview || activePreview.fileId === fileId);
  const imageSource = useProgressiveImageSource({
    fileId,
    originalUrl: fileUrl,
    width,
    height,
    optimizedImage: progressiveImage,
    checkpoints,
    enabled: isActiveImage,
    onOriginalLoad: notifyOriginalLoad,
    onOriginalError: handleOriginalError,
  });
  const loaded =
    loadedSource?.fileId === fileId &&
    (loadedSource.fileUrl === imageSource.url || imageSource.decodedReady);
  const isOriginalLoading = imageSource.isDetailLoading && isActiveImage;
  useLayoutEffect(() => {
    if (loaded) onReady();
  }, [loaded, onReady]);

  const averageColor = useMemo(
    () => getAverageColorFromBlurhash(blurhash),
    [blurhash],
  );

  const fillCanvasBackground = useFillCanvasBackground();

  const overlaySize = useContainerSize(overlayStageRef.current);

  const rawFitScale = useMemo(() => {
    if (
      overlaySize.width === 0 ||
      overlaySize.height === 0 ||
      imageNaturalSize.width === 0 ||
      imageNaturalSize.height === 0
    ) {
      return 0;
    }

    return Math.min(
      overlaySize.width / imageNaturalSize.width,
      overlaySize.height / imageNaturalSize.height,
    );
  }, [overlaySize, imageNaturalSize]);

  const fitScale = useMemo(() => Math.min(1, rawFitScale), [rawFitScale]);
  const minScale = fitScale > 0 ? fitScale : 1;
  const fitPosition = useMemo(
    () => getCenteredPosition(overlaySize, imageNaturalSize, fitScale),
    [fitScale, imageNaturalSize, overlaySize],
  );
  const inlineViewportRef = useMediaSwipeViewport(
    inlineRootRef,
    !isOverlayActive,
    true,
  );
  const overlayViewportRef = useMediaSwipeViewport(
    overlayStageRef,
    isOverlayActive,
    isAtFit,
  );
  const handleImageError = () => {
    if (!swipe.isActiveCard(swipe.key)) return;
    swipe.cancel();
    if (imageSource.isOptimized && progressiveImage) {
      imageSource.onError();
      toast.error("Could not load optimized image", {
        action: {
          label: "Load original",
          onClick: imageSource.requestOriginal,
        },
      });
    } else onError();
  };

  const { containerStyle, containerClassName, imageStyle, imageClassName } =
    useBackgroundStyles(
      loaded,
      averageColor,
      effectiveImageBackground,
      fillCanvasBackground,
    );

  const overlayReady =
    isOverlayActive &&
    fitScale > 0 &&
    overlaySize.width > 0 &&
    overlaySize.height > 0;
  const effectiveOverlayScale = overlayScale > 0 ? overlayScale : fitScale;
  const overlayMinPositionY = overlayReady
    ? getOverlayMinPositionY(
        effectiveOverlayScale,
        overlaySize.height,
        imageNaturalSize.height,
      )
    : null;
  const overlayStageStyle =
    loaded || !fillCanvasBackground
      ? containerStyle
      : getFillCanvasPlaceholderStyle(effectiveImageBackground, averageColor);
  const overlayStageClassName =
    loaded || !fillCanvasBackground
      ? containerClassName
      : getFillCanvasPlaceholderClassName(effectiveImageBackground);

  const handleImageLoad = useCallback(
    (event: React.SyntheticEvent<HTMLImageElement>) => {
      if (
        !swipe.isActiveCard(swipe.key) ||
        currentSourceRef.current.fileId !== fileId ||
        currentSourceRef.current.fileUrl !== fileUrl
      )
        return;
      const image = event.currentTarget;
      setLoadedSource({ fileId, fileUrl: imageSource.url });
      setImageNaturalSize({
        width: progressiveImage && width ? width : image.naturalWidth,
        height: progressiveImage && height ? height : image.naturalHeight,
      });

      imageSource.onLoad();
    },
    [
      fileId,
      fileUrl,
      swipe.key,
      swipe.isActiveCard,
      progressiveImage,
      width,
      height,
      imageSource.onLoad,
      imageSource.url,
    ],
  );

  const toggleInlineExpanded = useCallback(() => {
    setInlineExpanded((prev) => {
      if (prev) window.scrollTo({ top: 0, behavior: "auto" });
      return !prev;
    });
  }, [setInlineExpanded]);

  const setCurrentScale = useCallback(
    (scale: number) => {
      const changed = currentScaleRef.current !== scale;
      currentScaleRef.current = scale;
      if (changed) {
        const instance = transformRef.current?.instance;
        if (instance && overlayReady) {
          instance.setup.minPositionY = getOverlayMinPositionY(
            scale,
            overlaySize.height,
            imageNaturalSize.height,
          );
        }
        setOverlayScale((prev) =>
          Math.abs(prev - scale) > 0.005 ? scale : prev,
        );
      }
      if (
        changed &&
        detailRequestModeRef.current !== "fit" &&
        requestedZoomFeedbackRef.current === zoomFeedbackSource &&
        (!activePreview || activePreview.fileId === fileId)
      )
        if (detailRequestModeRef.current === "settled")
          imageSource.scheduleDetail(scale);
        else imageSource.requestDetail(scale);
    },
    [
      zoomFeedbackSource,
      activePreview,
      fileId,
      overlayReady,
      overlaySize.height,
      imageNaturalSize.height,
      imageSource.requestDetail,
      imageSource.scheduleDetail,
    ],
  );
  const inlineViewport = inlineRootRef.current;
  useEffect(() => {
    const viewport = inlineViewport;
    if (!inlineExpanded || isOverlayActive || !width || !viewport) return;
    const requestDetail = () =>
      imageSource.requestDetail(
        Math.min(1, viewport.clientWidth / width),
        true,
      );
    requestDetail();
    const observer = new ResizeObserver(requestDetail);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [
    inlineExpanded,
    isOverlayActive,
    width,
    inlineViewport,
    imageSource.requestDetail,
  ]);

  const setCurrentPosition = useCallback((x: number, y: number) => {
    currentPositionRef.current = { x, y };
  }, []);

  const getCurrentScale = useCallback(() => currentScaleRef.current, []);

  const stopActiveTransformMotion = useCallback(() => {
    stopTransformMotion(transformRef.current);
    isZoomingRef.current = false;
    isPanningRef.current = false;
    setIsPanning(false);
  }, []);

  const setZoomIntent = useCallback(
    (intent: ZoomIntent) => {
      zoomIntentRef.current = intent;
      if (intent === "fit" && detailRequestModeRef.current !== "settled")
        imageSource.cancelScheduledDetail();
    },
    [imageSource.cancelScheduledDetail],
  );

  useEffect(
    () => () => imageSource.cancelScheduledDetail(),
    [viewerMode, imageSource.cancelScheduledDetail],
  );

  const clampToBounds = useCallback(
    (x: number, y: number, scale: number) => {
      if (
        overlaySize.width === 0 ||
        overlaySize.height === 0 ||
        imageNaturalSize.width === 0 ||
        imageNaturalSize.height === 0
      ) {
        return { x, y };
      }

      const scaledWidth = imageNaturalSize.width * scale;
      const scaledHeight = imageNaturalSize.height * scale;
      const centerX = (overlaySize.width - scaledWidth) / 2;
      const centerY = (overlaySize.height - scaledHeight) / 2;

      let clampedX = x;
      let clampedY = y;

      if (scaledWidth <= overlaySize.width) {
        clampedX = centerX;
      } else {
        const minX = overlaySize.width - scaledWidth;
        clampedX = Math.min(0, Math.max(minX, clampedX));
      }

      if (scaledHeight <= overlaySize.height) {
        clampedY = centerY;
      } else {
        const bottomClearance = getOverlayBottomClearance(
          scale,
          overlaySize.height,
          imageNaturalSize.height,
        );
        const minY = overlaySize.height - scaledHeight - bottomClearance;
        clampedY = Math.min(0, Math.max(minY, clampedY));
      }

      return { x: clampedX, y: clampedY };
    },
    [imageNaturalSize, overlaySize],
  );

  const getVerticalBoundY = useCallback(
    (scale: number, edge: "top" | "bottom") => {
      if (
        overlaySize.height === 0 ||
        imageNaturalSize.height === 0 ||
        scale === 0
      ) {
        return 0;
      }

      const scaledHeight = imageNaturalSize.height * scale;
      if (scaledHeight <= overlaySize.height) {
        return (overlaySize.height - scaledHeight) / 2;
      }

      const bottomClearance = getOverlayBottomClearance(
        scale,
        overlaySize.height,
        imageNaturalSize.height,
      );
      const minY = overlaySize.height - scaledHeight - bottomClearance;
      return edge === "top" ? 0 : minY;
    },
    [imageNaturalSize.height, overlaySize.height],
  );

  useLayoutEffect(() => {
    if (previousModeRef.current === viewerMode) return;
    previousModeRef.current = viewerMode;
    zoomIntentRef.current = "fit";
    setModeChangeToken((prev) => prev + 1);
  }, [viewerMode]);

  useLayoutEffect(() => {
    zoomIntentRef.current = "fit";
    hasNotifiedLoadRef.current = false;
    isZoomingRef.current = false;
    isPanningRef.current = false;
    setIsPanning(false);
  }, [fileId, fileUrl]);

  useEffect(() => {
    if (!isOverlayActive) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        void returnInline();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOverlayActive, returnInline]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyboardEvent(event)) return;

      if (event.key === "t" || event.key === "T") {
        event.preventDefault();
        void toggleTheater();
        return;
      }

      if (event.key === "f" || event.key === "F") {
        event.preventDefault();
        void toggleFullscreen();
        return;
      }

      if (event.key === "b" || event.key === "B") {
        event.preventDefault();
        cycleImageBackground();
        return;
      }

      if (!isOverlayActive && (event.key === "z" || event.key === "Z")) {
        event.preventDefault();
        toggleInlineExpanded();
        return;
      }

      if (!isOverlayActive) return;

      const controls = transformRef.current;
      if (!controls) return;

      const panStep = 40;
      const { x, y } = currentPositionRef.current;
      const currentScale = currentScaleRef.current;

      switch (event.key) {
        case "+":
        case "=": {
          event.preventDefault();
          requestZoomFeedback();
          const targetScale = Math.min(MAX_ZOOM, currentScale + 0.2);
          controls.instance.setup.minPositionY = getOverlayMinPositionY(
            targetScale,
            overlaySize.height,
            imageNaturalSize.height,
          );
          controls.zoomIn(0.2, 150, "easeOut");
          return;
        }
        case "-": {
          event.preventDefault();
          requestZoomFeedback();
          const targetScale = Math.max(fitScale, currentScale - 0.2);
          controls.instance.setup.minPositionY = getOverlayMinPositionY(
            targetScale,
            overlaySize.height,
            imageNaturalSize.height,
          );
          controls.zoomOut(0.2, 150, "easeOut");
          return;
        }
        case "0":
          event.preventDefault();
          requestZoomFeedback();
          detailRequestModeRef.current = "fit";
          imageSource.cancelScheduledDetail();
          setZoomIntent("fit");
          stopActiveTransformMotion();
          controls.centerView(fitScale, 0, "linear");
          return;
        case "z":
        case "Z": {
          event.preventDefault();
          requestZoomFeedback();
          const nearOneX = isNearScale(currentScale, 1);
          const targetScale = nearOneX
            ? fitScale
            : Math.min(MAX_ZOOM, Math.max(fitScale, 1));
          if (targetScale === fitScale) {
            detailRequestModeRef.current = "fit";
            imageSource.cancelScheduledDetail();
          } else imageSource.requestDetail(targetScale);
          setZoomIntent(targetScale === fitScale ? "fit" : "1x");
          stopActiveTransformMotion();
          controls.centerView(targetScale, 0, "linear");
          return;
        }
        case "ArrowUp":
        case "Numpad8":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x, y + panStep, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "ArrowDown":
        case "Numpad2":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x, y - panStep, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "ArrowLeft":
        case "Numpad4":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x + panStep, y, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "ArrowRight":
        case "Numpad6":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x - panStep, y, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "PageUp":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x, y + panStep * 6, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "PageDown":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const clamped = clampToBounds(x, y - panStep * 6, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "Home":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const targetY = getVerticalBoundY(currentScale, "top");
            const clamped = clampToBounds(x, targetY, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        case "End":
          if (currentScale <= fitScale + SCALE_TOLERANCE) return;
          event.preventDefault();
          {
            stopActiveTransformMotion();
            const targetY = getVerticalBoundY(currentScale, "bottom");
            const clamped = clampToBounds(x, targetY, currentScale);
            controls.setTransform(
              clamped.x,
              clamped.y,
              currentScale,
              0,
              "linear",
            );
          }
          return;
        default:
          return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    clampToBounds,
    cycleImageBackground,
    fitScale,
    getVerticalBoundY,
    imageNaturalSize.height,
    isOverlayActive,
    overlaySize.height,
    requestZoomFeedback,
    setZoomIntent,
    stopActiveTransformMotion,
    toggleFullscreen,
    toggleTheater,
    imageSource.cancelScheduledDetail,
    imageSource.requestDetail,
  ]);

  useEffect(() => {
    if (!isOverlayActive) return;
    overlayStageRef.current?.focus();
  }, [isOverlayActive]);

  const overlayRootClass = cn(
    "fixed inset-0 z-50",
    isOverlayActive ? "opacity-100" : "pointer-events-none opacity-0",
    isTheater ? "bg-black/95" : "bg-black",
  );

  return (
    <>
      <InlineViewer
        containerRef={inlineRootRef}
        viewportRef={inlineViewportRef}
        swipe={swipe}
        swipeActive={!isOverlayActive}
        hasNavigation={!!navigation}
        fileUrl={imageSource.url}
        fileId={fileId}
        fetchPriority={isActiveImage && !isOverlayActive ? "high" : "low"}
        averageColor={averageColor}
        loaded={loaded}
        isOriginalLoading={isOriginalLoading && !isOverlayActive}
        isExpanded={inlineExpanded}
        imageBackground={effectiveImageBackground}
        fillCanvasBackground={fillCanvasBackground}
        imageStyle={imageStyle}
        originalDimensions={progressiveImage ? originalDimensions : undefined}
        imageClassName={imageClassName}
        backgroundStyle={containerStyle}
        backgroundClass={containerClassName}
        onToggleZoom={toggleInlineExpanded}
        onLoad={handleImageLoad}
        onError={handleImageError}
        onToggleTheater={toggleTheater}
        onToggleFullscreen={toggleFullscreen}
        onCycleBackground={cycleImageBackground}
        quickActions={quickActionControls}
      >
        {children}
      </InlineViewer>

      <div
        className={overlayRootClass}
        aria-hidden={!isOverlayActive}
        data-viewer-overlay={isOverlayActive || undefined}
      >
        <div
          ref={overlayViewportRef}
          data-image-swipe={navigation ? "" : undefined}
          onClickCapture={swipe.onClickCapture}
          {...overlayControlsVisibility.viewportProps}
          style={viewportStyle}
          className={cn(
            "bg-background group relative h-full w-full overflow-hidden",
            // Prevent browser-native pinch zoom/scroll on touch; the transform
            // library handles gestures inside the overlay.
            "touch-none",
            isPanning || swipe.session ? "cursor-grabbing" : "cursor-grab",
          )}
        >
          <MediaSwipeCard
            active={isOverlayActive}
            className={cn(
              "absolute inset-0 isolate z-10 overflow-hidden",
              navigation &&
                "inset-ring-border rounded-lg shadow-lg inset-ring-1",
            )}
          >
            <MediaSwipeContent active={isOverlayActive}>
              <ImageSwipeBackground
                className={overlayStageClassName}
                style={overlayStageStyle}
              />
              {overlayReady && (
                <TransformWrapper
                  ref={(instance) => {
                    if (!instance) return;
                    transformRef.current = instance;
                    return () => {
                      if (transformRef.current === instance)
                        transformRef.current = null;
                    };
                  }}
                  key={modeChangeToken}
                  minScale={minScale}
                  maxScale={MAX_ZOOM}
                  minPositionY={overlayMinPositionY}
                  initialScale={fitScale}
                  initialPositionX={fitPosition.x}
                  initialPositionY={fitPosition.y}
                  centerOnInit={false}
                  centerZoomedOut={true}
                  limitToBounds={true}
                  disablePadding={usesMousePointer}
                  autoAlignment={
                    usesMousePointer
                      ? { sizeX: 0, sizeY: 0 }
                      : { sizeX: 1000, sizeY: 1000 }
                  }
                  wheel={{ step: 0.0015 }}
                  panning={{ disabled: !!navigation && isAtFit }}
                  doubleClick={{ disabled: true }}
                  onWheelStart={() => {
                    requestZoomFeedback(true);
                    imageSource.scheduleDetail(currentScaleRef.current);
                    isZoomingRef.current = true;
                  }}
                  onWheelStop={() => {
                    isZoomingRef.current = false;
                  }}
                  onPinchStart={() => {
                    requestZoomFeedback(true);
                    imageSource.scheduleDetail(currentScaleRef.current);
                    isZoomingRef.current = true;
                  }}
                  onPinchStop={() => {
                    isZoomingRef.current = false;
                  }}
                  onPanningStart={() => {
                    isPanningRef.current = true;
                    setIsPanning(true);
                  }}
                  onPanningStop={() => {
                    isPanningRef.current = false;
                    setIsPanning(false);
                  }}
                >
                  {({ centerView }) => (
                    <>
                      <OverlayTransformState
                        fitScale={fitScale}
                        onScaleChange={setCurrentScale}
                        onPositionChange={setCurrentPosition}
                        onZoomIntentChange={setZoomIntent}
                        onFitChange={setIsAtFit}
                        onOneXChange={setIsAt1x}
                      />

                      <OverlayAxisCentering
                        containerSize={overlaySize}
                        imageNaturalSize={imageNaturalSize}
                        isZoomingRef={isZoomingRef}
                        isPanningRef={isPanningRef}
                      />

                      <OverlayFitReset
                        fitScale={fitScale}
                        fitPosition={fitPosition}
                        resetToken={`${fileId}:${modeChangeToken}:${imageNaturalSize.width}:${imageNaturalSize.height}`}
                        onScaleChange={setCurrentScale}
                        onZoomIntentChange={setZoomIntent}
                        isReady={loaded || !!originalDimensions}
                      />

                      <OverlayResizeClamp
                        fitScale={fitScale}
                        containerSize={overlaySize}
                        getCurrentScale={getCurrentScale}
                        onZoomIntentChange={setZoomIntent}
                        isReady={overlayReady}
                      />

                      <ZoomBadge
                        source={zoomFeedbackSource}
                        requestedSourceRef={requestedZoomFeedbackRef}
                      />

                      <TransformComponent
                        wrapperStyle={{ width: "100%", height: "100%" }}
                        wrapperProps={{
                          onDoubleClick: (event) => {
                            event.stopPropagation();
                            requestZoomFeedback();
                            const currentScale = getCurrentScale();
                            const isZoomedIn =
                              currentScale > fitScale * (1 + SCALE_TOLERANCE);

                            if (isZoomedIn) {
                              detailRequestModeRef.current = "fit";
                              imageSource.cancelScheduledDetail();
                              setZoomIntent("fit");
                              stopActiveTransformMotion();
                              centerView(fitScale, 200, "easeOut");
                              return;
                            }
                            const nearFit = fitScale >= 0.5;
                            const targetScale = nearFit
                              ? Math.min(MAX_ZOOM, fitScale * 2)
                              : Math.min(MAX_ZOOM, 1);

                            imageSource.requestDetail(targetScale);
                            stopActiveTransformMotion();
                            centerView(targetScale, 300, "easeOut");
                          },
                        }}
                      >
                        <div className="inline-block">
                          <img
                            src={imageSource.url}
                            alt={`File ${fileId}`}
                            fetchPriority={isActiveImage ? "high" : "low"}
                            style={{
                              ...imageStyle,
                              ...originalDimensions,
                            }}
                            className={cn(
                              "block max-h-none max-w-none select-none",
                              imageClassName,
                            )}
                            onLoad={handleImageLoad}
                            onError={handleImageError}
                          />
                        </div>
                      </TransformComponent>
                    </>
                  )}
                </TransformWrapper>
              )}
              {isOverlayActive && (
                <>
                  <MediaSwipeTint />
                  {children}
                </>
              )}
            </MediaSwipeContent>
          </MediaSwipeCard>
          {isOverlayActive && (
            <>
              <MediaSwipeUnderCard
                imageBackground={effectiveImageBackground}
                fillCanvasBackground={fillCanvasBackground}
              />
              {isOriginalLoading && <ImageDetailLoadingIndicator />}
              <OverlayControls
                controlsRef={overlayControlsRef}
                isVisible={overlayControlsVisibility.isVisible}
                controlsProps={overlayControlsVisibility.controlsProps}
                quickActions={quickActionControls}
                isReady={overlayReady && loaded && !activePreview}
                isAtFit={isAtFit}
                isAt1x={isAt1x}
                isTheater={isTheater}
                isFullscreen={isFullscreen}
                onToggleTheater={toggleTheater}
                onToggleFullscreen={toggleFullscreen}
                onCycleBackground={cycleImageBackground}
                onExit={returnInline}
                onFit={() => {
                  requestZoomFeedback();
                  detailRequestModeRef.current = "fit";
                  imageSource.cancelScheduledDetail();
                  setZoomIntent("fit");
                  stopActiveTransformMotion();
                  transformRef.current?.centerView(fitScale, 0, "linear");
                }}
                onOneX={() => {
                  requestZoomFeedback();
                  const targetScale = Math.min(MAX_ZOOM, Math.max(fitScale, 1));
                  imageSource.requestDetail(targetScale);
                  setZoomIntent("1x");
                  stopActiveTransformMotion();
                  transformRef.current?.centerView(targetScale, 0, "linear");
                }}
              />
            </>
          )}
        </div>
      </div>
    </>
  );
}

function InlineViewer({
  containerRef,
  viewportRef,
  swipe,
  swipeActive,
  hasNavigation,
  fileUrl,
  fileId,
  fetchPriority,
  averageColor,
  loaded,
  isOriginalLoading,
  isExpanded,
  imageBackground,
  fillCanvasBackground,
  imageStyle,
  originalDimensions,
  imageClassName,
  backgroundStyle,
  backgroundClass,
  onToggleZoom,
  onLoad,
  onError,
  onToggleTheater,
  onToggleFullscreen,
  onCycleBackground,
  children,
  quickActions,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  viewportRef: React.RefCallback<HTMLDivElement>;
  swipe: ReturnType<typeof useMediaSwipe>["swipe"];
  swipeActive: boolean;
  hasNavigation: boolean;
  fileUrl: string;
  fileId: number;
  fetchPriority: "high" | "low";
  averageColor: string | undefined;
  loaded: boolean;
  isOriginalLoading: boolean;
  isExpanded: boolean;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
  imageStyle: React.CSSProperties;
  originalDimensions?: { width: number; height: number };
  imageClassName: string;
  backgroundStyle: React.CSSProperties;
  backgroundClass: string;
  onToggleZoom: () => void;
  onLoad: (event: React.SyntheticEvent<HTMLImageElement>) => void;
  onError: () => void;
  onToggleTheater: () => void;
  onToggleFullscreen: () => void;
  onCycleBackground: () => void;
  children?: React.ReactNode;
  quickActions?: React.ReactNode;
}) {
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(
    null,
  );
  const bottomSentinelRef = useRef<HTMLDivElement>(null);
  const [isBottomVisible, setIsBottomVisible] = useState(true);
  const [isInView, setIsInView] = useState(true);

  const handleInlineDoubleTap = useCallback(
    (event: React.TouchEvent<HTMLDivElement>) => {
      const target = event.target;
      if (
        !(target instanceof Element) ||
        !event.currentTarget.contains(target) ||
        target.closest("[data-viewer-controls]")
      ) {
        lastTapRef.current = null;
        return;
      }
      if (event.changedTouches.length !== 1) return;

      const touch = event.changedTouches[0];
      const now = Date.now();
      const previous = lastTapRef.current;
      // Guard against accidental theater entry during scroll/gesture by
      // requiring taps to be close in both time and distance.
      const maxDelayMs = 250;
      const maxDistance = 24;

      if (previous) {
        const deltaTime = now - previous.time;
        const deltaX = touch.clientX - previous.x;
        const deltaY = touch.clientY - previous.y;
        const distance = Math.hypot(deltaX, deltaY);

        if (deltaTime <= maxDelayMs && distance <= maxDistance) {
          lastTapRef.current = null;
          onToggleTheater();
          return;
        }
      }

      lastTapRef.current = {
        time: now,
        x: touch.clientX,
        y: touch.clientY,
      };
    },
    [onToggleTheater],
  );

  useEffect(() => {
    const container = containerRef.current;
    const bottomSentinel = bottomSentinelRef.current;
    if (!container || !bottomSentinel) return;

    const containerObserver = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0 },
    );

    const bottomObserver = new IntersectionObserver(
      ([entry]) => {
        setIsBottomVisible(entry.isIntersecting);
      },
      { threshold: 0 },
    );

    containerObserver.observe(container);
    bottomObserver.observe(bottomSentinel);
    return () => {
      containerObserver.disconnect();
      bottomObserver.disconnect();
    };
  }, []);

  const fillCanvasPlaceholderStyle = useMemo<React.CSSProperties>(
    () => getFillCanvasPlaceholderStyle(imageBackground, averageColor),
    [averageColor, imageBackground],
  );
  const { activePreview, viewportStyle, previewMinHeight } = useMediaSwipe();

  return (
    <div
      ref={viewportRef}
      data-image-swipe={hasNavigation ? "" : undefined}
      onClickCapture={swipe.onClickCapture}
      style={{
        ...viewportStyle,
        minHeight: swipeActive && activePreview ? previewMinHeight : undefined,
        height: swipeActive
          ? (swipe.session?.height ??
            (activePreview ? swipe.activeHeight : undefined))
          : undefined,
      }}
      className={cn(
        "bg-background group relative flex items-center justify-center overflow-hidden",
        hasNavigation && "touch-pan-y touch-pinch-zoom",
        isExpanded ? viewerMinHeight : viewerFixedHeight,
        hasNavigation
          ? swipeActive && swipe.session
            ? "cursor-grabbing"
            : "cursor-grab"
          : isExpanded
            ? "cursor-zoom-out"
            : "cursor-zoom-in",
      )}
      onClick={onToggleZoom}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onToggleTheater();
      }}
      onTouchEnd={handleInlineDoubleTap}
    >
      {swipeActive && (
        <MediaSwipeUnderCard
          imageBackground={imageBackground}
          fillCanvasBackground={fillCanvasBackground}
          imageSizing={isExpanded ? "expanded" : "fit"}
        />
      )}
      <MediaSwipeCard
        active={swipeActive}
        className={cn(
          "relative isolate z-10 flex w-full items-center justify-center self-stretch overflow-hidden",
          !isExpanded && "h-full",
          hasNavigation &&
            "inset-ring-border rounded-lg shadow-lg inset-ring-1",
        )}
      >
        <MediaSwipeContent
          active={swipeActive}
          imageSizing={isExpanded ? "expanded" : "fit"}
        >
          <ImageSwipeBackground
            style={
              !loaded && fillCanvasBackground
                ? fillCanvasPlaceholderStyle
                : backgroundStyle
            }
            className={
              !loaded && fillCanvasBackground
                ? getFillCanvasPlaceholderClassName(imageBackground)
                : backgroundClass
            }
          />
          <img
            src={fileUrl}
            alt={`File ${fileId}`}
            fetchPriority={fetchPriority}
            style={{
              ...imageStyle,
              ...(isExpanded && originalDimensions
                ? {
                    width: `min(${originalDimensions.width}px, 100%)`,
                    height: "auto",
                    aspectRatio: `${originalDimensions.width} / ${originalDimensions.height}`,
                  }
                : undefined),
            }}
            className={cn(
              "relative block select-none",
              imageClassName,
              isExpanded
                ? "max-w-full"
                : "max-h-full max-w-full object-contain",
            )}
            onLoad={onLoad}
            onError={onError}
          />
          {swipeActive && <MediaSwipeTint />}
          {children}
        </MediaSwipeContent>
      </MediaSwipeCard>
      {isOriginalLoading && isInView && (
        <ImageDetailLoadingIndicator fixed={isExpanded} />
      )}
      <div
        ref={bottomSentinelRef}
        className="absolute right-0 bottom-0 h-px w-px"
      />
      <InlineModeControls
        quickActions={quickActions}
        isExpanded={isExpanded}
        isBottomVisible={isBottomVisible}
        isInView={isInView}
        onToggleTheater={onToggleTheater}
        onToggleFullscreen={onToggleFullscreen}
        onCycleBackground={onCycleBackground}
      />
    </div>
  );
}

function InlineModeControls({
  quickActions,
  isExpanded,
  isBottomVisible,
  isInView,
  onToggleTheater,
  onToggleFullscreen,
  onCycleBackground,
}: {
  quickActions?: React.ReactNode;
  isExpanded: boolean;
  isBottomVisible: boolean;
  isInView: boolean;
  onToggleTheater: () => void;
  onToggleFullscreen: () => void;
  onCycleBackground: () => void;
}) {
  if (!isInView) return null;

  return (
    <div
      data-viewer-controls="inline"
      className={cn(
        "bottom-4 z-30 flex gap-1 opacity-50 transition-opacity focus-within:opacity-100 hover:opacity-100 has-[[aria-expanded=true]]:opacity-100",
        isExpanded
          ? isBottomVisible
            ? "short:bottom-8 absolute right-0"
            : cn(
                "fixed right-6",
                "short:bottom-[calc(var(--footer-height-short)+1rem)] bottom-[calc(var(--footer-height)+1rem)] sm:bottom-[calc(var(--footer-height-sm)+1rem)]",
              )
          : "absolute right-4",
      )}
    >
      <div
        className="bg-card/90 pointer-hover:opacity-0 pointer-hover:group-hover:opacity-100 flex cursor-default gap-1 rounded-md border p-1 opacity-100 shadow-lg backdrop-blur-sm transition-opacity focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100"
        onDoubleClick={(e) => e.stopPropagation()}
      >
        {quickActions}
        <Toggle
          variant="outline"
          size="sm"
          pressed={false}
          className="hover:bg-accent hover:text-accent-foreground"
          onClick={(event) => {
            event.stopPropagation();
            onCycleBackground();
          }}
          title="Cycle background (B)"
        >
          <IconPalette className="size-4" />
        </Toggle>

        <Toggle
          variant="outline"
          size="sm"
          pressed={false}
          className="hover:bg-accent hover:text-accent-foreground"
          onClick={(event) => {
            event.stopPropagation();
            onToggleTheater();
          }}
          title="Theater mode (T)"
        >
          <IconArrowsMaximize className="size-4" />
        </Toggle>

        <Toggle
          variant="outline"
          size="sm"
          pressed={false}
          className="hover:bg-accent hover:text-accent-foreground"
          onClick={(event) => {
            event.stopPropagation();
            onToggleFullscreen();
          }}
          title="Fullscreen (F)"
        >
          <IconMaximize className="size-4" />
        </Toggle>
      </div>
    </div>
  );
}

function OverlayControls({
  controlsRef,
  isVisible,
  controlsProps,
  quickActions,
  isReady,
  isAtFit,
  isAt1x,
  isTheater,
  isFullscreen,
  onToggleTheater,
  onToggleFullscreen,
  onCycleBackground,
  onExit,
  onFit,
  onOneX,
}: {
  controlsRef: React.RefObject<HTMLDivElement | null>;
  isVisible: boolean;
  controlsProps: Pick<
    React.HTMLAttributes<HTMLDivElement>,
    "onPointerEnter" | "onPointerLeave" | "onFocus" | "onBlur"
  >;
  quickActions?: React.ReactNode;
  isReady: boolean;
  isAtFit: boolean;
  isAt1x: boolean;
  isTheater: boolean;
  isFullscreen: boolean;
  onToggleTheater: () => void;
  onToggleFullscreen: () => void;
  onCycleBackground: () => void;
  onExit: () => void;
  onFit: () => void;
  onOneX: () => void;
}) {
  return (
    <div
      ref={controlsRef}
      data-viewer-controls="overlay"
      data-controls-visible={isVisible ? "true" : "false"}
      {...controlsProps}
      className={cn(
        "bg-card/95 absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 cursor-default gap-1 rounded-md border p-1 shadow-lg transition-[opacity,translate] motion-reduce:transition-none",
        "has-focus-visible:pointer-events-auto has-focus-visible:translate-y-0 has-focus-visible:opacity-100 has-[[aria-expanded=true]]:pointer-events-auto has-[[aria-expanded=true]]:translate-y-0 has-[[aria-expanded=true]]:opacity-100",
        isVisible
          ? "translate-y-0 opacity-100 duration-100 ease-out"
          : "pointer-events-none opacity-0 duration-200 ease-out motion-safe:translate-y-4",
      )}
    >
      {quickActions}
      <Toggle
        variant="outline"
        size="sm"
        pressed={isAtFit}
        disabled={!isReady}
        className="hover:bg-accent hover:text-accent-foreground disabled:opacity-100"
        onClick={(event) => {
          event.stopPropagation();
          onFit();
        }}
        title="Fit to screen (0)"
      >
        <span className="text-xs font-medium">Fit</span>
      </Toggle>

      <Toggle
        variant="outline"
        size="sm"
        pressed={isAt1x}
        disabled={!isReady}
        className="hover:bg-accent hover:text-accent-foreground disabled:opacity-100"
        onClick={(event) => {
          event.stopPropagation();
          onOneX();
        }}
        title="Original size (Z)"
      >
        <span className="text-xs font-medium">1x</span>
      </Toggle>

      <div className="bg-border mx-1 w-px" />

      <Toggle
        variant="outline"
        size="sm"
        pressed={false}
        className="hover:bg-accent hover:text-accent-foreground"
        onClick={(event) => {
          event.stopPropagation();
          onCycleBackground();
        }}
        title="Cycle background (B)"
      >
        <IconPalette className="size-4" />
      </Toggle>

      <Toggle
        variant="outline"
        size="sm"
        pressed={isTheater}
        className="hover:bg-accent hover:text-accent-foreground"
        onClick={(event) => {
          event.stopPropagation();
          onToggleTheater();
        }}
        title="Theater mode (T)"
      >
        <IconArrowsMaximize className="size-4" />
      </Toggle>

      <Toggle
        variant="outline"
        size="sm"
        pressed={isFullscreen}
        className="hover:bg-accent hover:text-accent-foreground"
        onClick={(event) => {
          event.stopPropagation();
          onToggleFullscreen();
        }}
        title="Fullscreen (F)"
      >
        <IconMaximize className="size-4" />
      </Toggle>

      <div className="bg-border mx-1 w-px" />

      <Toggle
        variant="outline"
        size="sm"
        pressed={false}
        className="hover:bg-accent hover:text-accent-foreground"
        onClick={(event) => {
          event.stopPropagation();
          onExit();
        }}
        title="Exit viewer (Esc)"
      >
        <IconX className="size-4" />
      </Toggle>
    </div>
  );
}

function OverlayTransformState({
  fitScale,
  onScaleChange,
  onPositionChange,
  onZoomIntentChange,
  onFitChange,
  onOneXChange,
}: {
  fitScale: number;
  onScaleChange: (scale: number) => void;
  onPositionChange: (x: number, y: number) => void;
  onZoomIntentChange: (intent: ZoomIntent) => void;
  onFitChange: (value: boolean) => void;
  onOneXChange: (value: boolean) => void;
}) {
  const isAtFitRef = useRef<boolean | null>(null);
  const isAtOneXRef = useRef<boolean | null>(null);
  const { state } = useControls();

  const reportState = useCallback(
    (currentState: ReactZoomPanPinchState) => {
      onScaleChange(currentState.scale);
      onPositionChange(currentState.positionX, currentState.positionY);
      const isAtFit = isNearScale(currentState.scale, fitScale);
      const isAt1x = isNearScale(currentState.scale, 1);

      if (isAtFit !== isAtFitRef.current) {
        isAtFitRef.current = isAtFit;
        onFitChange(isAtFit);
      }

      if (isAt1x !== isAtOneXRef.current) {
        isAtOneXRef.current = isAt1x;
        onOneXChange(isAt1x);
      }

      if (isAtFit) {
        onZoomIntentChange("fit");
        return;
      }

      if (isAt1x) {
        onZoomIntentChange("1x");
        return;
      }

      onZoomIntentChange("free");
    },
    [
      fitScale,
      onScaleChange,
      onPositionChange,
      onZoomIntentChange,
      onFitChange,
      onOneXChange,
    ],
  );

  useTransformEffect(({ state: currentState }) => reportState(currentState));
  useEffect(() => reportState(state), [reportState, state]);

  return null;
}

function OverlayAxisCentering({
  containerSize,
  imageNaturalSize,
  isZoomingRef,
  isPanningRef,
}: {
  containerSize: { width: number; height: number };
  imageNaturalSize: { width: number; height: number };
  isZoomingRef: React.MutableRefObject<boolean>;
  isPanningRef: React.MutableRefObject<boolean>;
}) {
  const { setTransform } = useControls();
  const epsilon = 0.5;

  useTransformEffect(({ state }) => {
    if (!isZoomingRef.current || isPanningRef.current) return;
    if (
      containerSize.width === 0 ||
      containerSize.height === 0 ||
      imageNaturalSize.width === 0 ||
      imageNaturalSize.height === 0
    ) {
      return;
    }

    const scaledWidth = imageNaturalSize.width * state.scale;
    const scaledHeight = imageNaturalSize.height * state.scale;
    const centerX = (containerSize.width - scaledWidth) / 2;
    const centerY = (containerSize.height - scaledHeight) / 2;
    let nextX = state.positionX;
    let nextY = state.positionY;

    if (scaledWidth <= containerSize.width + epsilon) {
      nextX = centerX;
    }

    if (scaledHeight <= containerSize.height + epsilon) {
      nextY = centerY;
    }

    if (
      Math.abs(nextX - state.positionX) < epsilon &&
      Math.abs(nextY - state.positionY) < epsilon
    ) {
      return;
    }

    setTransform(nextX, nextY, state.scale, 0, "linear");
  });

  return null;
}

function OverlayFitReset({
  fitScale,
  fitPosition,
  resetToken,
  onScaleChange,
  onZoomIntentChange,
  isReady,
}: {
  fitScale: number;
  fitPosition: { x: number; y: number };
  resetToken: string;
  onScaleChange: (scale: number) => void;
  onZoomIntentChange: (intent: ZoomIntent) => void;
  isReady: boolean;
}) {
  const controls = useControls();
  const controlsRef = useRef(controls);
  const lastTokenRef = useRef<string | null>(null);

  useEffect(() => {
    controlsRef.current = controls;
  }, [controls]);

  useLayoutEffect(() => {
    if (!isReady || fitScale <= 0) return;
    if (lastTokenRef.current === resetToken) return;

    lastTokenRef.current = resetToken;

    onZoomIntentChange("fit");
    onScaleChange(fitScale);
    stopTransformMotion(controlsRef.current);
    // The replacement bitmap may still have the previous image's DOM size.
    controlsRef.current.setTransform(
      fitPosition.x,
      fitPosition.y,
      fitScale,
      0,
      "linear",
    );
  }, [
    fitScale,
    fitPosition,
    isReady,
    resetToken,
    onScaleChange,
    onZoomIntentChange,
  ]);

  return null;
}

function OverlayResizeClamp({
  fitScale,
  containerSize,
  getCurrentScale,
  onZoomIntentChange,
  isReady,
}: {
  fitScale: number;
  containerSize: { width: number; height: number };
  getCurrentScale: () => number;
  onZoomIntentChange: (intent: ZoomIntent) => void;
  isReady: boolean;
}) {
  const controls = useControls();
  const controlsRef = useRef(controls);
  const lastSizeRef = useRef(containerSize);

  useEffect(() => {
    controlsRef.current = controls;
  }, [controls]);

  useEffect(() => {
    if (!isReady || fitScale <= 0) return;

    const lastSize = lastSizeRef.current;
    const sizeChanged =
      lastSize.width !== containerSize.width ||
      lastSize.height !== containerSize.height;

    if (!sizeChanged) return;

    lastSizeRef.current = containerSize;

    const currentScale = getCurrentScale();
    const nearFit = isNearScale(currentScale, fitScale);
    const nearOneX = isNearScale(currentScale, 1);

    if (currentScale > MAX_ZOOM) {
      stopTransformMotion(controlsRef.current);
      controlsRef.current.centerView(MAX_ZOOM, 0, "linear");
      return;
    }

    if (currentScale < fitScale) {
      stopTransformMotion(controlsRef.current);
      controlsRef.current.centerView(fitScale, 0, "linear");
      onZoomIntentChange("fit");
      return;
    }

    if (currentScale <= 1 + SCALE_TOLERANCE) {
      const targetScale = nearOneX ? 1 : fitScale;
      stopTransformMotion(controlsRef.current);
      controlsRef.current.centerView(targetScale, 0, "linear");
      onZoomIntentChange(targetScale === 1 ? "1x" : "fit");
    } else if (nearFit) {
      stopTransformMotion(controlsRef.current);
      controlsRef.current.centerView(fitScale, 0, "linear");
      onZoomIntentChange("fit");
    }
  }, [containerSize, fitScale, getCurrentScale, isReady, onZoomIntentChange]);

  return null;
}

function ZoomBadge({
  source,
  requestedSourceRef,
}: {
  source: string;
  requestedSourceRef: React.RefObject<string | null>;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { state: transformState } = useControls();
  const [notification, setNotification] = useState<{
    source: string;
    scale: number;
  } | null>(null);
  const lastScaleRef = useRef(transformState.scale);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  useTransformEffect(({ state }) => {
    const hasMeaningfulChange =
      Math.abs(state.scale - lastScaleRef.current) >= 0.01;
    if (!hasMeaningfulChange) return;

    lastScaleRef.current = state.scale;
    if (requestedSourceRef.current !== source) return;
    setNotification({ source, scale: state.scale });

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    timeoutRef.current = setTimeout(() => {
      setNotification(null);
    }, 850);
  });

  const activeNotification =
    notification && notification.source === source ? notification : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center pb-[15vh]">
      <AnimatePresence>
        {activeNotification && (
          <motion.div
            key={activeNotification.source}
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{
              opacity: 0,
              transition: {
                duration: prefersReducedMotion ? 0 : 0.1,
                ease: "easeOut",
              },
            }}
            className="bg-card/95 text-foreground rounded-md border px-3 py-2 text-sm font-medium tabular-nums shadow-lg"
          >
            {activeNotification.scale.toFixed(2)}×
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function getFillCanvasPlaceholderStyle(
  imageBackground: ImageBackground,
  averageColor: string | undefined,
): React.CSSProperties {
  if (imageBackground === "average" && averageColor) {
    return { backgroundColor: averageColor };
  }
  return {};
}

function getFillCanvasPlaceholderClassName(imageBackground: ImageBackground) {
  switch (imageBackground) {
    case "checkerboard":
      return "bg-(image:--checkerboard-bg) bg-size-[20px_20px]";
    case "solid":
    case "average":
    default:
      return "bg-background";
  }
}

function useBackgroundStyles(
  loaded: boolean,
  averageColor: string | undefined,
  imageBackground: ImageBackground,
  fillCanvasBackground: boolean,
) {
  const containerStyle = useMemo(() => {
    if (
      fillCanvasBackground &&
      loaded &&
      imageBackground === "average" &&
      averageColor
    ) {
      return { backgroundColor: averageColor };
    }
    return {};
  }, [fillCanvasBackground, loaded, imageBackground, averageColor]);

  const containerClassName = useMemo(() => {
    if (fillCanvasBackground && loaded) {
      switch (imageBackground) {
        case "checkerboard":
          return "bg-(image:--checkerboard-bg) bg-size-[20px_20px]";
        case "solid":
          return "bg-background";
        case "average":
          return "";
        default:
          return "bg-background";
      }
    }
    return "";
  }, [imageBackground, fillCanvasBackground, loaded]);

  const imageClassName = useMemo(() => {
    if (fillCanvasBackground) return "";
    switch (imageBackground) {
      case "checkerboard":
        return "bg-(image:--checkerboard-bg) bg-size-[20px_20px]";
      case "solid":
        return "bg-background";
      case "average":
        return "";
      default:
        return "bg-background";
    }
  }, [imageBackground, fillCanvasBackground]);

  const imageStyle = useMemo(() => {
    if (
      !fillCanvasBackground &&
      imageBackground === "average" &&
      averageColor
    ) {
      return { backgroundColor: averageColor };
    }
    return {};
  }, [fillCanvasBackground, imageBackground, averageColor]);

  return { containerStyle, containerClassName, imageStyle, imageClassName };
}

function useContainerSize(container: HTMLElement | null) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!container) return;

    const updateSize = () => {
      setSize({
        width: container.clientWidth,
        height: container.clientHeight,
      });
    };

    updateSize();
    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);
    return () => resizeObserver.disconnect();
  }, [container]);

  return size;
}

function isNearScale(current: number, target: number): boolean {
  return Math.abs(current - target) <= target * SCALE_TOLERANCE;
}

function getCenteredPosition(
  containerSize: { width: number; height: number },
  imageNaturalSize: { width: number; height: number },
  scale: number,
) {
  if (
    containerSize.width === 0 ||
    containerSize.height === 0 ||
    imageNaturalSize.width === 0 ||
    imageNaturalSize.height === 0 ||
    scale === 0
  ) {
    return { x: 0, y: 0 };
  }

  return {
    x: (containerSize.width - imageNaturalSize.width * scale) / 2,
    y: (containerSize.height - imageNaturalSize.height * scale) / 2,
  };
}
