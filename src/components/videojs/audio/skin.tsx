// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

"use client";

import "../styles/audio/compat.css";
import { Container as ContainerPrimitive } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { PlaybackHotkeys } from "./behaviors/playback-hotkeys";
import { AudioControls } from "./controls";
import { ErrorDialog } from "./shared/error-dialog";
import { StatusAnnouncer } from "./shared/status-announcer";
import type { Slider as SliderPrimitive } from "@videojs/react";
import type { ReactNode } from "react";

export interface AudioSkinProps extends Omit<
  ContainerPrimitive.Props,
  "children"
> {
  children?: ReactNode;
  renderThumbnail?: SliderPrimitive.Thumbnail.ImageProps["render"];
  controls?: ReactNode;
}

export function AudioSkin({
  children,
  className,
  renderThumbnail,
  controls,
  ...props
}: AudioSkinProps = {}) {
  return (
    <ContainerPrimitive
      className={cn(
        "media-skin",
        "rounded-media-player font-media text-media text-media-foreground @container/media-root relative block h-full w-full overflow-hidden [--spacing:var(--media-spacing)]",
        "after:pointer-events-none after:absolute after:inset-0 after:z-50 after:rounded-[inherit] after:border after:border-(--media-frame-border)",
        "focus-visible:outline-media-ring outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
        "bg-media-background shadow-media-hairline overflow-visible!",
        className,
      )}
      data-theme="compat"
      data-preset="audio"
      {...props}
    >
      {children}
      <ErrorDialog />
      {controls === undefined ? (
        <AudioControls renderThumbnail={renderThumbnail} />
      ) : (
        controls
      )}

      <PlaybackHotkeys />
      <StatusAnnouncer />
    </ContainerPrimitive>
  );
}
