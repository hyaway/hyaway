// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { BufferingIndicator, Controls, Time, Tooltip } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { TimeSlider } from "../../video/shared/time-slider";
import { VolumePopover } from "../../video/shared/volume-popover";
import { LiveButton } from "./live-button";
import { PlayButton } from "./play-button";
import type { ThumbnailSlot } from "../../video/shared/time-slider";
import type { ReactNode } from "react";

export function ControlsRow({
  audio = false,
  captions,
  live = false,
  menu,
  rate,
  seekBackward,
  seekForward,
  actions,
  quickActions,
  center = false,
}: ControlsSlots & {
  audio?: boolean;
  live?: boolean;
  menu?: ReactNode;
  center?: boolean;
} = {}) {
  return (
    <Controls.Group
      className={
        "audio-controls flex flex-wrap items-center justify-between gap-2 rtl:flex-row-reverse"
      }
    >
      <Controls.Group
        className={cn(
          "flex items-center gap-1 rtl:flex-row-reverse",
          "min-w-0",
        )}
      >
        <Controls.Group
          data-audio-inline-playback-controls=""
          className={
            center ? "media-lg:flex hidden items-center gap-1" : "contents"
          }
        >
          <PlayButton />
          {seekBackward}
          {seekForward}
        </Controls.Group>
        {live && <LiveButton />}
        {!audio && <VolumePopover />}
        {!live && (
          <Time.Group
            className={
              "flex shrink-0 items-center gap-1 px-1.5 tabular-nums rtl:flex-row-reverse"
            }
          >
            <Time.Value
              className={cn(
                "focus-visible:outline-media-ring cursor-pointer rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2",
                center ? "media-lg:hidden" : "media-xs:hidden",
                "data-disabled:cursor-not-allowed data-disabled:opacity-40 forced-colors:data-disabled:text-[GrayText] forced-colors:data-disabled:opacity-100",
              )}
              type="current"
              toggle
            />
            <Time.Value
              className={cn(
                "hidden data-unavailable:opacity-50",
                center ? "media-lg:inline" : "media-xs:inline",
              )}
              type="current"
            />
            <Time.Separator
              className={cn(
                "hidden opacity-70 data-unavailable:opacity-50",
                center ? "media-lg:inline" : "media-xs:inline",
              )}
            />
            <Time.Value
              className={cn(
                "hidden opacity-70 data-unavailable:opacity-50",
                center ? "media-lg:inline" : "media-xs:inline",
              )}
              type="duration"
            />
          </Time.Group>
        )}
      </Controls.Group>

      <Controls.Group
        className={
          "ml-auto flex flex-wrap items-center justify-end gap-1 rtl:flex-row-reverse"
        }
      >
        {captions}
        {rate}
        {audio && <VolumePopover />}
        {quickActions}
        {actions}
        {menu}
      </Controls.Group>
    </Controls.Group>
  );
}

export interface ControlsSlots extends ThumbnailSlot {
  actions?: ReactNode;
  quickActions?: ReactNode;
  /** The captions toggle, supplied by the video presets because the audio presets have no text track feature. */
  captions?: ReactNode;
  /** The playback-rate control, supplied by the on-demand audio preset. */
  rate?: ReactNode;
  /** The skip-back control, supplied by the presets that have a timeline. */
  seekBackward?: ReactNode;
  /** The skip-forward control, supplied by the presets that have a timeline. */
  seekForward?: ReactNode;
}

export function ControlsContent({
  audio = false,
  captions,
  center = false,
  live = false,
  menu,
  rate,
  renderThumbnail,
  seekBackward,
  seekForward,
  top,
  actions,
  quickActions,
}: ControlsSlots & {
  audio?: boolean;
  center?: boolean;
  live?: boolean;
  menu?: ReactNode;
  top?: ReactNode;
} = {}) {
  return (
    <BufferingIndicator className={"group/buffering contents"}>
      {!audio && (
        <Controls.Backdrop
          className={cn(
            "pointer-events-none absolute inset-0 z-10 bg-(image:--media-controls-gradient) group-not-data-visible/buffering:not-data-visible:hidden forced-colors:bg-none",
            "not-data-started:[visibility:var(--media-controls-before-start,hidden)]",
          )}
        />
      )}
      <Controls.Content
        className={cn(
          "group/controls pointer-events-none absolute inset-0 z-30",
          audio &&
            "bg-media-background text-media-foreground relative! inset-auto!",
        )}
      >
        <Tooltip.Provider>
          {top && (
            <Controls.Group
              className={cn(
                "media-max-2xl:end-2 media-max-2xl:top-2 pointer-events-auto absolute end-3 top-2.5 flex items-center gap-1 group-not-data-visible/controls:pointer-events-none",
                "media-high-contrast:rounded-lg media-high-contrast:bg-media-background forced-colors:rounded-lg forced-colors:bg-[Canvas]",
                "forced-colors:inset-x-0 forced-colors:top-0 forced-colors:justify-end forced-colors:rounded-none! forced-colors:px-3 forced-colors:py-2.5",
                "media-max-2xl:forced-colors:px-2 media-max-2xl:forced-colors:py-2 media-max-2xl:forced-colors:top-0 media-max-2xl:forced-colors:end-0",
                "forced-colors:end-0",
                "duration-media-instant group-not-data-visible/controls:duration-media-base transition-[opacity,transform] ease-out group-not-data-visible/controls:opacity-0 motion-reduce:transition-none",
                "motion-safe:group-not-data-visible/controls:transform-[translateY(var(--media-spacing))]",
                "not-data-started:[visibility:var(--media-controls-before-start,hidden)]",
                "media-before-start-fade:not-data-started:opacity-0",
              )}
            >
              {top}
            </Controls.Group>
          )}
          {center && (
            <Controls.Group
              data-audio-playback-controls=""
              className={cn(
                "pointer-events-auto flex items-center gap-3 group-not-data-visible/controls:pointer-events-none rtl:flex-row-reverse",
                !audio && "group-data-visible/buffering:hidden!",
                audio
                  ? "media-lg:hidden justify-center py-3"
                  : "absolute top-1/2 left-1/2 transform-[translate(-50%,-50%)]",
                "media-high-contrast:rounded-lg media-high-contrast:bg-media-background forced-colors:bg-transparent!",
                "duration-media-instant group-not-data-visible/controls:duration-media-base transition-[opacity,transform] ease-out group-not-data-visible/controls:opacity-0 motion-reduce:transition-none",
                !audio &&
                  "motion-safe:group-not-data-visible/controls:transform-[translate(-50%,-50%)_scale(0.9)]",
              )}
            >
              {seekBackward}
              <PlayButton
                className={
                  audio
                    ? "media-max-360:size-11! size-14.5!"
                    : cn(
                        "media-high-contrast:bg-media-background! bg-[rgba(0,0,0,0.4)]! forced-colors:bg-[ButtonFace]!",
                        "hover:bg-[rgba(0,0,0,0.6)]! focus-visible:bg-[rgba(0,0,0,0.6)]! aria-expanded:bg-[rgba(0,0,0,0.6)]!",
                        "media-high-contrast:hover:bg-media-foreground! media-high-contrast:focus-visible:bg-media-foreground! media-high-contrast:aria-expanded:bg-media-foreground!",
                        "forced-colors:hover:bg-[Highlight]! forced-colors:focus-visible:bg-[Highlight]! forced-colors:aria-expanded:bg-[Highlight]!",
                        "media-max-360:size-11! size-14.5!",
                      )
                }
                iconClassName={"size-7! media-max-360:size-5!"}
                tooltip={false}
              />
              {seekForward}
            </Controls.Group>
          )}
          <div
            className={cn(
              "pointer-events-auto absolute inset-x-2 bottom-2 flex flex-col gap-0 group-not-data-visible/controls:pointer-events-none",
              "media-high-contrast:rounded-lg media-high-contrast:bg-media-background forced-colors:rounded-lg forced-colors:bg-[Canvas]",
              "duration-media-instant group-not-data-visible/controls:duration-media-base transition-[opacity,transform] ease-out group-not-data-visible/controls:opacity-0 motion-reduce:transition-none",
              "motion-safe:group-not-data-visible/controls:transform-[translateY(var(--media-spacing))]",
              audio && "static! px-2.5 py-2",
              !audio &&
                "media-before-start-fade:group-not-data-started/controls:opacity-0 group-not-data-started/controls:[visibility:var(--media-controls-before-start,hidden)] forced-colors:inset-x-0 forced-colors:bottom-0 forced-colors:rounded-none! forced-colors:px-2 forced-colors:py-2",
            )}
          >
            {!live && (
              <TimeSlider audio={audio} renderThumbnail={renderThumbnail} />
            )}
            <ControlsRow
              audio={audio}
              captions={captions}
              live={live}
              menu={menu}
              rate={rate}
              seekBackward={center && !audio ? undefined : seekBackward}
              seekForward={center && !audio ? undefined : seekForward}
              actions={actions}
              quickActions={quickActions}
              center={center}
            />
          </div>
        </Tooltip.Provider>
      </Controls.Content>
    </BufferingIndicator>
  );
}
