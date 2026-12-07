// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { BufferingIndicator, Controls, Time, Tooltip } from "@videojs/react";
import { usePlayer } from "@videojs/react/video";

import { cn } from "@/lib/resolve-class-name";

import { LiveButton } from "./live-button";
import { PlayButton } from "./play-button";
import { TimeSlider } from "./time-slider";
import { VolumePopover } from "./volume-popover";
import type { ThumbnailSlot } from "./time-slider";
import type { ReactNode } from "react";

export function ControlsRow({
  audio = false,
  captions,
  live = false,
  menu,
  rate,
  seekBackward,
  seekForward,
  quickActions,
  viewControls,
}: ControlsSlots & { audio?: boolean; live?: boolean; menu?: ReactNode } = {}) {
  return (
    <Controls.Group
      className={
        "video-controls flex flex-wrap items-center justify-between gap-2 rtl:flex-row-reverse"
      }
    >
      <Controls.Group
        className={cn(
          "flex items-center gap-1 rtl:flex-row-reverse",
          "min-w-0",
        )}
      >
        <PlayButton />
        {seekBackward}
        {seekForward}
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
                "media-xs:hidden focus-visible:outline-media-ring cursor-pointer rounded-sm outline-none focus-visible:outline-2 focus-visible:outline-offset-2",
                "data-disabled:cursor-not-allowed data-disabled:opacity-40 forced-colors:data-disabled:text-[GrayText] forced-colors:data-disabled:opacity-100",
              )}
              type="current"
              toggle
            />
            <Time.Value
              className={"media-xs:inline hidden data-unavailable:opacity-50"}
              type="current"
            />
            <Time.Separator
              className={
                "media-xs:inline hidden opacity-70 data-unavailable:opacity-50"
              }
            />
            <Time.Value
              className={
                "media-xs:inline hidden opacity-70 data-unavailable:opacity-50"
              }
              type="duration"
            />
          </Time.Group>
        )}
      </Controls.Group>

      <Controls.Group
        className={"ms-auto flex items-center gap-1 rtl:flex-row-reverse"}
      >
        {captions}
        {rate}
        {quickActions}
        {viewControls}
        {menu ?? (audio && <VolumePopover />)}
      </Controls.Group>
    </Controls.Group>
  );
}

export interface ControlsSlots extends ThumbnailSlot {
  quickActions?: ReactNode;
  viewControls?: ReactNode;
  /** The captions toggle, supplied by the video presets because the audio presets have no text track feature. */
  captions?: ReactNode;
  /** The playback-rate control, supplied by the on-demand audio preset. */
  rate?: ReactNode;
  /** The skip-back control, supplied by the presets that have a timeline. */
  seekBackward?: ReactNode;
  /** The skip-forward control, supplied by the presets that have a timeline. */
  seekForward?: ReactNode;
}

function CenterPlaybackControls({
  seekBackward,
  seekForward,
}: {
  seekBackward?: ReactNode;
  seekForward?: ReactNode;
}) {
  const paused = usePlayer((state) => state.paused);

  return (
    <Controls.Group
      className={cn(
        "pointer-events-auto absolute top-1/2 left-1/2 flex min-h-1/3 min-w-1/3 transform-[translate(-50%,-50%)] items-center justify-center gap-3 p-6 group-not-data-visible/controls:pointer-events-none group-data-visible/buffering:hidden! rtl:flex-row-reverse",
        "media-high-contrast:rounded-lg media-high-contrast:bg-media-background forced-colors:bg-transparent!",
        "duration-media-instant group-not-data-visible/controls:duration-media-base transition-[opacity,transform] ease-out group-not-data-visible/controls:opacity-0 motion-reduce:transition-none",
        "motion-safe:group-not-data-visible/controls:transform-[translate(-50%,-50%)_scale(0.9)]",
        !paused &&
          "pointer-events-none opacity-0 duration-media-base pointer-hover:pointer-events-auto group-data-visible/controls:pointer-hover:hover:opacity-100 group-data-visible/controls:pointer-hover:hover:duration-media-instant motion-safe:transform-[translate(-50%,-50%)_scale(0.9)] motion-safe:group-data-visible/controls:pointer-hover:hover:transform-[translate(-50%,-50%)_scale(1)]",
      )}
    >
      {seekBackward}
      <PlayButton
        className={cn(
          "media-high-contrast:bg-media-background! bg-[rgba(0,0,0,0.4)]! forced-colors:bg-[ButtonFace]!",
          "hover:bg-[rgba(0,0,0,0.6)]! focus-visible:bg-[rgba(0,0,0,0.6)]! aria-expanded:bg-[rgba(0,0,0,0.6)]!",
          "media-high-contrast:hover:bg-media-foreground! media-high-contrast:focus-visible:bg-media-foreground! media-high-contrast:aria-expanded:bg-media-foreground!",
          "forced-colors:hover:bg-[Highlight]! forced-colors:focus-visible:bg-[Highlight]! forced-colors:aria-expanded:bg-[Highlight]!",
          "media-max-360:size-10! size-14.5!",
        )}
        iconClassName={"size-7! media-max-360:size-5!"}
        tooltip={false}
      />
      {seekForward}
    </Controls.Group>
  );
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
  quickActions,
  viewControls,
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
          audio && "relative! inset-auto!",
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
            <CenterPlaybackControls
              seekBackward={seekBackward}
              seekForward={seekForward}
            />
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
              seekBackward={center ? undefined : seekBackward}
              seekForward={center ? undefined : seekForward}
              quickActions={quickActions}
              viewControls={viewControls}
            />
          </div>
        </Tooltip.Provider>
      </Controls.Content>
    </BufferingIndicator>
  );
}
