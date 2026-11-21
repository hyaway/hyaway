// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

"use client";

import "../styles/video/compat.css";
import { Container as ContainerPrimitive } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { VideoGestures } from "./behaviors/gestures";
import { VideoHotkeys } from "./behaviors/hotkeys";
import { VideoControls } from "./controls";
import { ErrorDialog } from "./shared/error-dialog";
import { Indicators } from "./shared/indicators";
import { SeekIndicator } from "./shared/seek-indicator";
import { StatusAnnouncer } from "./shared/status-announcer";
import { BufferingIndicator, Poster } from "./shared/video-feedback";
import type {
  Poster as PosterPrimitive,
  Slider as SliderPrimitive,
} from "@videojs/react";
import type { ReactNode } from "react";

export interface VideoSkinProps extends Omit<
  ContainerPrimitive.Props,
  "children"
> {
  children?: ReactNode;
  renderPoster?: PosterPrimitive.ImageProps["render"];
  renderThumbnail?: SliderPrimitive.Thumbnail.ImageProps["render"];
  quickActions?: ReactNode;
  viewControls?: ReactNode;
  overflowControls?: ReactNode;
  fullscreenButton?: ReactNode;
  onFullscreenToggle?: () => void;
  noGestures?: boolean;
}

export function VideoSkin({
  children,
  className,
  renderPoster,
  renderThumbnail,
  quickActions,
  viewControls,
  overflowControls,
  fullscreenButton,
  onFullscreenToggle,
  noGestures,
  ...props
}: VideoSkinProps = {}) {
  return (
    <ContainerPrimitive
      className={cn(
        "media-skin",
        "rounded-media-player font-media text-media text-media-foreground @container/media-root relative block h-full w-full overflow-hidden [--spacing:var(--media-spacing)]",
        "after:pointer-events-none after:absolute after:inset-0 after:z-50 after:rounded-[inherit] after:border after:border-(--media-frame-border)",
        "focus-visible:outline-media-ring outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
        "bg-black",
        className,
      )}
      data-theme="compat"
      data-preset="video"
      {...props}
    >
      {children}
      <Poster renderImage={renderPoster} />
      <BufferingIndicator />
      <ErrorDialog />
      <VideoControls
        renderThumbnail={renderThumbnail}
        quickActions={quickActions}
        viewControls={viewControls}
        overflowControls={overflowControls}
        fullscreenButton={fullscreenButton}
      />

      <VideoHotkeys onFullscreenToggle={onFullscreenToggle} />
      <VideoGestures
        disabled={noGestures}
        onFullscreenToggle={onFullscreenToggle}
      />
      <StatusAnnouncer />
      <Indicators>
        <SeekIndicator />
      </Indicators>
    </ContainerPrimitive>
  );
}
