// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  createContext,
  useCallback,
  useContext,
  useImperativeHandle,
  useLayoutEffect,
  useState,
} from "react";
import { motion } from "motion/react";
import { useImageSwipe } from "./use-image-swipe";
import { ImageSwipePreview } from "./image-swipe-preview";
import type { ImageSwipeNavigation } from "./use-image-swipe";
import type { CSSProperties, ReactNode, RefObject } from "react";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import { useFillCanvasBackground } from "@/stores/file-viewer-settings-store";
import { useImageBackgroundCycle } from "@/hooks/use-image-background-cycle";
import { cn } from "@/lib/utils";

interface MediaSwipeState {
  swipe: ReturnType<typeof useImageSwipe>;
  navigation?: ImageSwipeNavigation;
  setViewport: (viewport: HTMLElement | null) => void;
  setEnabled: (enabled: boolean) => void;
  onReady: () => void;
  imageBackground: ImageBackground;
  cycleImageBackground: () => void;
}

const MediaSwipeContext = createContext<MediaSwipeState | null>(null);

export function MediaSwipeBoundary({
  fileId,
  fileUrl,
  navigation,
  children,
}: {
  fileId: number;
  fileUrl: string;
  navigation?: ImageSwipeNavigation;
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
    >
      {children}
    </MediaSwipeProvider>
  );
}

function MediaSwipeProvider({
  fileId,
  fileUrl,
  navigation,
  children,
}: {
  fileId: number;
  fileUrl: string;
  navigation?: ImageSwipeNavigation;
  children: ReactNode;
}) {
  const [viewport, setViewport] = useState<HTMLElement | null>(null);
  const [enabled, setEnabled] = useState(true);
  const { imageBackground, cycleImageBackground } = useImageBackgroundCycle();
  const [ready, setReady] = useState<{
    fileId: number;
    fileUrl: string;
  } | null>(null);
  const swipe = useImageSwipe({
    viewport,
    fileId,
    navigation,
    enabled,
    loaded: ready?.fileId === fileId && ready.fileUrl === fileUrl,
  });
  const onReady = useCallback(
    () =>
      setReady((current) =>
        current?.fileId === fileId && current.fileUrl === fileUrl
          ? current
          : { fileId, fileUrl },
      ),
    [fileId, fileUrl],
  );
  return (
    <MediaSwipeContext
      value={{
        swipe,
        navigation,
        setViewport,
        setEnabled,
        onReady,
        imageBackground,
        cycleImageBackground,
      }}
    >
      {children}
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
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  useImperativeHandle<HTMLDivElement | null, HTMLDivElement | null>(
    ref,
    () => element,
    [element],
  );
  useLayoutEffect(() => {
    if (active) setEnabled(enabled);
  }, [active, enabled, setEnabled]);
  return useCallback(
    (node: HTMLDivElement | null) => {
      setElement(node);
      if (active) setViewport(node);
    },
    [active, setViewport],
  );
}

export function MediaSwipeViewport({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { swipe, navigation, setViewport, setEnabled } = useMediaSwipe();
  useLayoutEffect(() => setEnabled(true), [setEnabled]);
  return (
    <div
      ref={setViewport}
      data-media-swipe=""
      onClickCapture={swipe.onClickCapture}
      className={cn(
        "group relative h-full w-full overflow-hidden",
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
  const { swipe, navigation } = useMediaSwipe();
  return (
    <motion.div
      data-swipe-card=""
      className={cn(
        "bg-background relative z-10 h-full w-full overflow-hidden",
        navigation && "inset-ring-border rounded-lg shadow-lg inset-ring-1",
        className,
      )}
      style={{
        ...style,
        x: swipe.x,
        y: swipe.y,
        rotate: swipe.rotate,
      }}
    >
      {children}
      <MediaSwipeTint />
    </motion.div>
  );
}

export function MediaSwipeTint() {
  const { swipe } = useMediaSwipe();
  if (!swipe.session) return null;
  return (
    <motion.div
      aria-hidden="true"
      data-swipe-tint=""
      className="bg-primary/5 pointer-events-none absolute inset-0 z-10"
      style={{ opacity: swipe.tintOpacity } as CSSProperties}
    />
  );
}

export function MediaSwipeUnderCard({
  imageBackground,
  fillCanvasBackground,
  videoSizing,
}: {
  imageBackground?: ImageBackground;
  fillCanvasBackground?: boolean;
  videoSizing?: "natural" | "fill";
}) {
  const { swipe, imageBackground: viewerBackground } = useMediaSwipe();
  const globalFill = useFillCanvasBackground();
  const target = swipe.session?.target;
  if (!target) return null;
  return (
    <ImageSwipePreview
      key={target.fileId}
      target={target}
      scale={swipe.underScale}
      y={swipe.underY}
      imageBackground={imageBackground ?? viewerBackground}
      fillCanvasBackground={fillCanvasBackground ?? globalFill}
      videoSizing={videoSizing}
    />
  );
}
