// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  VolumePopover as VolumePopoverPrimitive,
  VolumeSlider,
} from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { MuteButton } from "./mute-button";
import { ButtonTooltip } from "./tooltip";

export function VolumePopover() {
  return (
    <VolumePopoverPrimitive.Root
      openOnHover
      delay={200}
      closeDelay={100}
      side="top"
    >
      <ButtonTooltip delay={0} disabled sticky>
        <VolumePopoverPrimitive.Trigger render={<MuteButton />} />
      </ButtonTooltip>
      <VolumePopoverPrimitive.Popup
        className={cn(
          "m-0 overflow-visible border-0",
          "media-transitioning:opacity-0 media-transitioning:blur-media-hidden-popup media-transitioning:scale-media-hidden-popup",
          "data-[side=bottom]:origin-top data-[side=left]:origin-right data-[side=right]:origin-left data-[side=top]:origin-bottom",
          "data-[side=top]:[--media-popup-translate-y-distance:var(--media-popup-translate-distance)]",
          "data-[side=bottom]:[--media-popup-translate-y-distance:calc(var(--media-popup-translate-distance)*-1)]",
          "data-[side=left]:[--media-popup-translate-x-distance:var(--media-popup-translate-distance)]",
          "data-[side=right]:[--media-popup-translate-x-distance:calc(var(--media-popup-translate-distance)*-1)]",
          "media-transitioning:scale-none!",
          "data-starting-style:transform-[translate(var(--media-popup-translate-x-distance,0),var(--media-popup-translate-y-distance,0))_scale(var(--media-hidden-popup-scale))]",
          "data-ending-style:transform-[scale(var(--media-hidden-popup-scale))]",
          "before:pointer-events-auto before:absolute",
          "data-[side=top]:before:inset-x-0 data-[side=top]:before:top-full",
          "data-[side=bottom]:before:inset-x-0 data-[side=bottom]:before:bottom-full",
          "data-[side=left]:before:inset-y-0 data-[side=left]:before:left-full",
          "data-[side=right]:before:inset-y-0 data-[side=right]:before:right-full",
          "data-[side=bottom]:before:h-(--media-popup-side-offset) data-[side=top]:before:h-(--media-popup-side-offset)",
          "data-[side=left]:before:w-(--media-popup-side-offset) data-[side=right]:before:w-(--media-popup-side-offset)",
          "transition-media-popup data-ending-style:duration-media-instant",
          "bg-popover text-popover-foreground ring-foreground/5 z-20 h-24 w-9 rounded-none px-1 py-3 shadow-2xl ring-1 forced-colors:outline",
          "[--media-popover-side-offset:calc(var(--media-spacing)*6)] [--media-popup-side-offset:var(--media-popover-side-offset)]",
        )}
      >
        <VolumeSlider.Root
          className={
            "relative flex size-full cursor-pointer justify-center data-disabled:cursor-not-allowed data-disabled:opacity-40"
          }
          orientation="vertical"
          thumbAlignment="edge"
        >
          <VolumeSlider.Track
            className={cn(
              "bg-muted dark:bg-neutral-600 absolute bottom-0 left-1/2 h-full w-3.5 transform-[translateX(-50%)] overflow-hidden rounded-4xl forced-colors:forced-color-adjust-none",
              "before:bg-muted-foreground/40 before:absolute before:inset-0 dark:before:hidden forced-colors:before:hidden",
              "forced-colors:border forced-colors:border-solid forced-colors:border-[CanvasText] forced-colors:bg-[Canvas]",
            )}
          >
            <VolumeSlider.Fill
              className={
                "bg-primary absolute bottom-0 left-0 h-[var(--media-slider-fill,0%)] w-full forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none"
              }
            />
          </VolumeSlider.Track>
          <VolumeSlider.Thumb
            className={cn(
              "border-primary ring-ring/50 absolute bottom-[var(--media-slider-fill,0%)] left-1/2 size-5 transform-[translate(-50%,50%)] rounded-4xl border bg-white shadow-sm transition-colors hover:ring-4 focus-visible:ring-4",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
              "forced-colors:bg-[Highlight] forced-colors:forced-color-adjust-none",
              "forced-colors:border forced-colors:border-solid forced-colors:border-[CanvasText]",
            )}
          />
        </VolumeSlider.Root>
      </VolumePopoverPrimitive.Popup>
    </VolumePopoverPrimitive.Root>
  );
}
