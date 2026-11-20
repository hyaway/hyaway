// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  motion,
  useComposedRefs,
  useMotionTemplate,
  useMotionValue,
} from "motion/react";
import {
  useFileViewerStartExpanded,
  useFillCanvasBackground,
  useVideoStartExpanded,
} from "@/stores/file-viewer-settings-store";
import { useImageBackgroundCycle } from "@/hooks/use-image-background-cycle";
import { cn } from "@/lib/utils";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { isImageProjectFile } from "@/lib/mime-utils";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import {
  MEDIA_SWIPE_TINT_MAX_OPACITY,
  SWIPE_CARD_EXIT_DURATION,
  SWIPE_CARD_GROWTH_EASING,
} from "@/lib/swipe-card-constants";
import { useImageSwipe } from "./use-image-swipe";
import { ImageSwipePreview } from "./image-swipe-preview";
import { useViewerMode } from "./use-viewer-mode";
import { viewerFixedHeight } from "./style-constants";
import type {
  ImageSwipeNavigation,
  ImageSwipeTarget,
  MediaSwipeExit,
} from "./use-image-swipe";
import type {
  CSSProperties,
  Dispatch,
  ReactNode,
  RefObject,
  SetStateAction,
} from "react";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

const EXIT_TIMING = {
  duration: SWIPE_CARD_EXIT_DURATION * 1000,
  easing: "cubic-bezier(0, 0, 0.58, 1)",
  fill: "both",
} satisfies KeyframeAnimationOptions;

interface MediaSwipeState extends ReturnType<typeof useViewerMode> {
  inlineExpanded: boolean;
  setInlineExpanded: Dispatch<SetStateAction<boolean>>;
  videoZoomFill: boolean;
  setVideoZoomFill: Dispatch<SetStateAction<boolean>>;
  swipe: ReturnType<typeof useImageSwipe>;
  navigation?: ImageSwipeNavigation;
  setViewport: (viewport: HTMLElement | null) => void;
  setEnabled: (enabled: boolean) => void;
  onReady: () => void;
  imageBackground: ImageBackground;
  cycleImageBackground: () => void;
  activePreview: ImageSwipeNavigation["previous"];
  viewportStyle: CSSProperties;
  previewMinHeight?: string;
  entryTransformOrigin?: string;
}

const MediaSwipeContext = createContext<MediaSwipeState | null>(null);

export function MediaSwipeBoundary({
  fileId,
  fileUrl,
  navigation,
  initialPreview,
  children,
}: {
  fileId: number;
  fileUrl: string;
  navigation?: ImageSwipeNavigation;
  initialPreview?: ImageSwipeTarget;
  children: ReactNode;
}) {
  const parent = useContext(MediaSwipeContext);
  return parent ? (
    children
  ) : (
    <MediaSwipeProvider
      fileId={fileId}
      fileUrl={fileUrl}
      navigation={navigation}
      initialPreview={initialPreview}
    >
      {children}
    </MediaSwipeProvider>
  );
}

function MediaSwipeProvider({
  fileId,
  fileUrl,
  navigation,
  initialPreview,
  children,
}: {
  fileId: number;
  fileUrl: string;
  navigation?: ImageSwipeNavigation;
  initialPreview?: ImageSwipeTarget;
  children: ReactNode;
}) {
  const mode = useViewerMode();
  const startExpanded = useFileViewerStartExpanded();
  const videoStartExpanded = useVideoStartExpanded();
  const [inlineExpanded, setInlineExpanded] = useState(startExpanded);
  const [videoZoomFill, setVideoZoomFill] = useState(videoStartExpanded);
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(0);
  useLayoutEffect(() => {
    if (!viewport) return;
    const updateWidth = () =>
      setViewportWidth(viewport.getBoundingClientRect().width);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [viewport]);
  const [enabled, setEnabled] = useState(true);
  const fillCanvasBackground = useFillCanvasBackground();
  const { imageBackground, cycleImageBackground } = useImageBackgroundCycle();
  const [ready, setReady] = useState<{
    fileId: number;
    fileUrl: string;
  } | null>(null);
  const sourceRef = useRef({ fileId, fileUrl });
  sourceRef.current = { fileId, fileUrl };
  const swipe = useImageSwipe({
    viewport,
    fileId,
    navigation,
    enabled,
    loaded:
      (ready?.fileId === fileId && ready.fileUrl === fileUrl) ||
      !!initialPreview,
  });
  const backgroundTarget = swipe.session?.target ?? swipe.activeTarget;
  const { data: backgroundMetadata } = useGetSingleFileMetadata(
    backgroundTarget?.fileId ?? fileId,
  );
  const metadata = backgroundMetadata ?? backgroundTarget?.metadata;
  const averageColor = metadata?.mime.startsWith("video/")
    ? undefined
    : getAverageColorFromBlurhash(metadata?.blurhash ?? undefined);
  const isImageTarget =
    !!metadata &&
    (metadata.mime.startsWith("image/") || isImageProjectFile(metadata.mime));
  const previewTarget = swipe.activeTarget ?? initialPreview;
  const activePreview =
    previewTarget &&
    (previewTarget.fileId !== fileId ||
      ready?.fileId !== fileId ||
      ready.fileUrl !== fileUrl)
      ? previewTarget
      : null;
  const expandedTargetHeight =
    mode.viewerMode === "inline" &&
    inlineExpanded &&
    isImageTarget &&
    metadata.width &&
    metadata.height &&
    viewportWidth > 0
      ? `max(var(--viewer-height), ${
          (Math.min(viewportWidth, metadata.width) * metadata.height) /
          metadata.width
        }px)`
      : undefined;
  const previewMinHeight =
    swipe.session?.target || activePreview ? expandedTargetHeight : undefined;
  const entryTransformOrigin =
    mode.viewerMode === "inline" && inlineExpanded
      ? `50% calc(${expandedTargetHeight ?? "var(--viewer-height)"} / 2)`
      : undefined;
  const viewportStyle: CSSProperties =
    !(swipe.session && !swipe.session.target) &&
    (!isImageTarget || fillCanvasBackground) &&
    imageBackground === "average" &&
    averageColor
      ? {
          backgroundColor: averageColor,
        }
      : {};
  const onReady = useCallback(() => {
    if (
      !swipe.isActiveCard(swipe.key) ||
      sourceRef.current.fileId !== fileId ||
      sourceRef.current.fileUrl !== fileUrl
    )
      return;
    setReady((current) =>
      current?.fileId === fileId && current.fileUrl === fileUrl
        ? current
        : { fileId, fileUrl },
    );
  }, [fileId, fileUrl, swipe.key, swipe.isActiveCard]);
  return (
    <MediaSwipeContext
      value={{
        ...mode,
        inlineExpanded,
        setInlineExpanded,
        videoZoomFill,
        setVideoZoomFill,
        swipe,
        navigation,
        setViewport,
        setEnabled,
        onReady,
        imageBackground,
        cycleImageBackground,
        viewportStyle,
        previewMinHeight,
        entryTransformOrigin,
        activePreview,
      }}
    >
      {/* Keep the fullscreen element mounted when the media type changes. */}
      <div
        ref={mode.fullscreenRootRef}
        data-media-immersive={mode.viewerMode !== "inline" || undefined}
        className="contents [&:fullscreen]:block [&:fullscreen]:h-dvh [&:fullscreen]:w-dvw [&:fullscreen]:bg-black"
      >
        {children}
      </div>
    </MediaSwipeContext>
  );
}

export function useMediaSwipe() {
  const value = useContext(MediaSwipeContext);
  if (!value)
    throw new Error("Media swipe components require MediaSwipeBoundary");
  return value;
}

export function useMediaSwipeViewport(
  ref: RefObject<HTMLDivElement | null>,
  active: boolean,
  enabled: boolean,
) {
  const { setViewport, setEnabled } = useMediaSwipe();
  const [, setElement] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => {
    if (active) setEnabled(enabled);
  }, [active, enabled, setEnabled]);
  const setViewportRef = useCallback(
    (node: HTMLDivElement | null) => {
      setElement(node);
      if (active) setViewport(node);
    },
    [active, setViewport],
  );
  return useComposedRefs(ref, setViewportRef);
}

export function MediaSwipeViewport({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const {
    swipe,
    navigation,
    setViewport,
    setEnabled,
    viewportStyle,
    previewMinHeight,
    viewerMode,
  } = useMediaSwipe();
  useLayoutEffect(() => setEnabled(true), [setEnabled]);
  return (
    <div
      ref={setViewport}
      data-media-swipe=""
      onClickCapture={swipe.onClickCapture}
      style={{ ...viewportStyle, minHeight: previewMinHeight }}
      className={cn(
        "bg-background group relative h-full w-full overflow-hidden",
        viewerMode === "inline" && viewerFixedHeight,
        navigation && "touch-pan-y touch-pinch-zoom",
        swipe.session ? "cursor-grabbing" : navigation && "cursor-grab",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function MediaSwipeSurface({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const { navigation, viewerMode, activePreview, previewMinHeight, swipe } =
    useMediaSwipe();
  return (
    <MediaSwipeCard
      className={cn(
        "bg-background relative z-10 h-full w-full overflow-hidden",
        navigation && "inset-ring-border rounded-lg shadow-lg inset-ring-1",
        className,
      )}
      style={{
        height: viewerMode === "inline" ? "var(--viewer-height)" : undefined,
        minHeight:
          !swipe.session && activePreview ? previewMinHeight : undefined,
        ...style,
      }}
    >
      <MediaSwipeContent>{children}</MediaSwipeContent>
      <MediaSwipeTint />
    </MediaSwipeCard>
  );
}

interface CardFrame {
  key: number;
  entry: MediaSwipeState["swipe"]["entry"];
  state: MediaSwipeState;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function MediaSwipeCard({
  children,
  className,
  style,
  active = true,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  active?: boolean;
}) {
  const state = useMediaSwipe();
  const { swipe } = state;
  const [frames, setFrames] = useState<Array<CardFrame>>(() => [
    {
      key: swipe.key,
      entry: active ? swipe.entry : null,
      state,
      children,
      className,
      style,
    },
  ]);
  const current = frames.at(-1);
  if (
    current?.key !== swipe.key ||
    current.state !== state ||
    current.children !== children ||
    current.className !== className ||
    current.style !== style ||
    current.entry !== (active ? swipe.entry : null)
  ) {
    setFrames([
      ...frames.filter(
        (frame) =>
          active && swipe.exits.some((exit) => exit.pose.key === frame.key),
      ),
      {
        key: swipe.key,
        entry: active ? swipe.entry : null,
        state,
        children,
        className,
        style,
      },
    ]);
  }
  return frames.map((frame) => (
    <MediaSwipeCardFrame
      key={frame.key}
      frame={frame}
      exit={
        active
          ? swipe.exits.find((exit) => exit.pose.key === frame.key)
          : undefined
      }
      onExitComplete={swipe.removeExit}
    />
  ));
}

function MediaSwipeCardFrame({
  frame,
  exit,
  onExitComplete,
}: {
  frame: CardFrame;
  exit?: MediaSwipeExit;
  onExitComplete: (key: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const entryAnimationRef = useRef<Animation | null>(null);
  const { swipe } = frame.state;
  const entryTransformOrigin =
    frame.entry && !exit && !swipe.session
      ? frame.state.entryTransformOrigin
      : undefined;
  useLayoutEffect(() => {
    if (ref.current)
      ref.current.style.transformOrigin = entryTransformOrigin ?? "";
  }, [entryTransformOrigin]);
  const translate = useMotionTemplate`${swipe.x}px ${swipe.y}px`;
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    // MotionStyle omits native translate; keep it separate from rotation.
    node.style.translate = translate.get();
    return translate.on("change", (value) => {
      node.style.translate = value;
    });
  }, [translate]);
  useLayoutEffect(() => {
    const node = ref.current;
    const entry = frame.entry;
    if (!node || !entry || entry.scale >= 1) return;
    node.style.boxShadow = "none";
    const animation = node.animate(
      [
        {
          scale: String(entry.scale),
          easing: `cubic-bezier(${SWIPE_CARD_GROWTH_EASING.join(",")})`,
        },
        { scale: "1" },
      ],
      EXIT_TIMING,
    );
    animation.startTime = entry.startTime;
    entryAnimationRef.current = animation;
    animation.addEventListener(
      "finish",
      () => {
        if (entryAnimationRef.current !== animation) return;
        animation.cancel();
        entryAnimationRef.current = null;
        node.style.removeProperty("box-shadow");
      },
      { once: true },
    );
    return () => {
      animation.cancel();
      node.style.removeProperty("box-shadow");
      if (entryAnimationRef.current === animation)
        entryAnimationRef.current = null;
    };
  }, [frame.entry]);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !exit) return;
    for (const image of node.querySelectorAll("img")) {
      image.fetchPriority = "low";
    }
    for (const media of node.querySelectorAll("video, audio")) {
      if (media instanceof HTMLMediaElement && !media.paused) media.pause();
    }
    const pose = exit.pose;
    const from = `${pose.x.get()}px ${pose.y.get()}px`;
    const to = `${exit.targetX}px ${exit.targetY}px`;
    const animation = node.animate(
      [
        { translate: from, transform: `rotate(${pose.rotate.get()}deg)` },
        { translate: to, transform: `rotate(${exit.targetRotate}deg)` },
      ],
      EXIT_TIMING,
    );
    animation.startTime = exit.startTime;
    animation.addEventListener("finish", () => onExitComplete(frame.key), {
      once: true,
    });
    return () => {
      animation.cancel();
      onExitComplete(frame.key);
    };
  }, [exit, frame.key, onExitComplete]);
  return (
    <motion.div
      ref={ref}
      data-swipe-card={exit ? undefined : ""}
      data-swipe-exit={exit ? exit.fileId : undefined}
      aria-hidden={exit ? true : undefined}
      inert={!!exit}
      className={cn(frame.className, exit && "pointer-events-none")}
      style={{
        ...(exit ? { height: "100%" } : undefined),
        ...frame.style,
        rotate: swipe.rotate,
        ...(exit
          ? {
              position: "absolute",
              inset: 0,
              width: "100%",
              zIndex: 20,
              pointerEvents: "none",
            }
          : undefined),
      }}
    >
      <MediaSwipeContext value={frame.state}>
        {frame.children}
      </MediaSwipeContext>
    </motion.div>
  );
}

export function MediaSwipeContent({
  children,
  imageSizing,
}: {
  children: ReactNode;
  imageSizing?: "fit" | "expanded";
}) {
  const {
    activePreview,
    imageBackground,
    swipe,
    viewerMode,
    inlineExpanded,
    videoZoomFill,
  } = useMediaSwipe();
  const fillCanvasBackground = useFillCanvasBackground();
  const scale = useMotionValue(1);
  const [reveal, setReveal] = useState({
    target: activePreview,
    pending: false,
    key: swipe.key,
  });
  if (
    reveal.key !== swipe.key ||
    (activePreview && activePreview.fileId !== reveal.target?.fileId)
  )
    setReveal({ target: activePreview, pending: false, key: swipe.key });
  const preview = activePreview ?? (reveal.pending ? reveal.target : null);
  const onRevealPendingChange = useCallback((pending: boolean) => {
    setReveal((current) =>
      current.pending === pending ? current : { ...current, pending },
    );
  }, []);
  return (
    <>
      <div
        className={cn("contents", activePreview && "invisible")}
        inert={!!activePreview}
      >
        {children}
      </div>
      {preview && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          data-swipe-active=""
        >
          <ImageSwipePreview
            key={preview.fileId}
            target={preview}
            kind="active"
            scale={scale}
            imageBackground={imageBackground}
            fillCanvasBackground={fillCanvasBackground}
            imageSizing={
              imageSizing ??
              (viewerMode === "inline" && inlineExpanded ? "expanded" : "fit")
            }
            videoSizing={videoZoomFill ? "fill" : "natural"}
            onRevealPendingChange={onRevealPendingChange}
          />
        </div>
      )}
    </>
  );
}

export function MediaSwipeTint() {
  const { swipe } = useMediaSwipe();
  if (!swipe.session) return null;
  return (
    <motion.div
      aria-hidden="true"
      data-swipe-tint=""
      className="pointer-events-none absolute inset-0 z-10"
      style={
        {
          opacity: swipe.tintOpacity,
          backgroundColor: `color-mix(in oklab, var(--primary) ${MEDIA_SWIPE_TINT_MAX_OPACITY * 100}%, transparent)`,
        } as CSSProperties
      }
    />
  );
}

export function MediaSwipeUnderCard({
  imageBackground,
  fillCanvasBackground,
  imageSizing,
}: {
  imageBackground?: ImageBackground;
  fillCanvasBackground?: boolean;
  imageSizing?: "fit" | "expanded";
}) {
  const {
    swipe,
    imageBackground: viewerBackground,
    viewerMode,
    inlineExpanded,
    videoZoomFill,
  } = useMediaSwipe();
  const globalFill = useFillCanvasBackground();
  const target = swipe.session?.target;
  if (!target) return null;
  return (
    <ImageSwipePreview
      key={target.fileId}
      target={target}
      scale={swipe.previewScale}
      imageBackground={imageBackground ?? viewerBackground}
      fillCanvasBackground={fillCanvasBackground ?? globalFill}
      imageSizing={
        imageSizing ??
        (viewerMode === "inline" && inlineExpanded ? "expanded" : "fit")
      }
      videoSizing={videoZoomFill ? "fill" : "natural"}
    />
  );
}
