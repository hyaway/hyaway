// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { speedText } from "@videojs/core/i18n/text/menu";
import { Menu, Text as TextPrimitive } from "@videojs/react";
import { PlaybackRateRadioGroup } from "@videojs/react/ui/playback-rate-radio-group";

import { cn } from "@/lib/resolve-class-name";

import { RadioItem } from "./menu-item";
import { PlaybackRateButton } from "./rate-button";
import { ButtonTooltip } from "./tooltip";

export function PlaybackRatePopover() {
  return (
    <Menu.Root side="top" align="center" boundary="viewport">
      <PlaybackRateRadioGroup.Root>
        <ButtonTooltip
          label={
            <TextPrimitive token={speedText.key}>
              {speedText.text}
            </TextPrimitive>
          }
        >
          <Menu.Trigger render={<PlaybackRateButton />} />
        </ButtonTooltip>
        <Menu.Popup
          data-slot="media-menu-content"
          className={cn(
            "m-0 overflow-visible border-0 text-inherit",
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
            "bg-media-popover text-media-popover-foreground z-20 m-0 max-w-(--media-menu-available-width) min-w-44 overflow-hidden! rounded-lg border-0 p-1",
            "surface-media [--media-popover-side-offset:calc(var(--media-spacing)*6)] [--media-popup-side-offset:var(--media-popover-side-offset)]",
            "max-h-[min(var(--media-menu-available-height,--spacing(56)),--spacing(56))] overscroll-none",
            "h-(--media-menu-height) w-(--media-menu-width)",
            "transition-media-popup media-transitioning:transition-media-popup",
            "media-high-contrast:outline forced-colors:outline",
            "min-w-0!",
          )}
        >
          <Menu.Content
            className={cn(
              "not-data-submenu:flex not-data-submenu:flex-col not-data-submenu:gap-0.5",
              "not-data-submenu:data-child-open:blur-media-hidden",
              "not-data-submenu:data-child-open:before:hidden",
              "data-submenu:media-transitioning:pointer-events-none data-submenu:media-transitioning:overflow-hidden",
              "data-submenu:media-transitioning:blur-media-hidden",
              "absolute max-h-full overflow-auto overscroll-none outline-hidden",
              "duration-media-menu transition-[transform,filter,clip-path] ease-out [clip-path:inset(0)]",
              "not-data-submenu:inset-x-1 not-data-submenu:top-1 not-data-submenu:max-h-[calc(100%-var(--media-spacing)*2)]",
              "not-data-submenu:data-child-open:transform-[translateX(-100%)]",
              "not-data-submenu:data-child-open:rtl:transform-[translateX(100%)]",
              "not-data-submenu:data-child-open:[clip-path:inset(0_0_0_100%)] not-data-submenu:data-child-open:rtl:[clip-path:inset(0_100%_0_0)]",
              "data-submenu:inset-x-0 data-submenu:top-0 data-submenu:z-10 data-submenu:p-1",
              "data-submenu:media-transitioning:transform-[translateX(100%)] data-submenu:media-transitioning:rtl:transform-[translateX(-100%)]",
              "data-submenu:media-transitioning:[clip-path:inset(0_100%_0_0)] data-submenu:media-transitioning:rtl:[clip-path:inset(0_0_0_100%)]",
            )}
          >
            <PlaybackRateRadioGroup.Options
              className={"flex flex-col gap-0.5"}
              renderItem={(props, item) => (
                <RadioItem {...props}>
                  <span>{item.label}</span>
                </RadioItem>
              )}
            ></PlaybackRateRadioGroup.Options>
          </Menu.Content>
        </Menu.Popup>
      </PlaybackRateRadioGroup.Root>
    </Menu.Root>
  );
}
