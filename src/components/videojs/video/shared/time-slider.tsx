// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  Slider as SliderPrimitive,
  TimeSlider as TimeSliderPrimitive,
} from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

export function TimeSlider({
  audio = false,
  renderThumbnail,
}: ThumbnailSlot & { audio?: boolean } = {}) {
  return (
    <div className={"w-full"}>
      <TimeSliderPrimitive.Root
        className={cn(
          "media-time-slider group/slider relative flex h-6 min-w-12 flex-1 cursor-pointer items-center",
          "data-disabled:cursor-not-allowed data-disabled:opacity-40 forced-colors:data-disabled:text-[GrayText] forced-colors:data-disabled:opacity-100",
        )}
        thumbAlignment="edge"
      >
        <TimeSliderPrimitive.Chapters
          className={"relative flex size-full items-center"}
          renderChapter={(props) => (
            <div
              className={cn(
                "clip-media-chapter-x absolute inset-0 flex items-center",
                "[--media-chapter-inset-end:0.5] [--media-chapter-inset-start:0.5]",
                "first-of-type:[--media-chapter-inset-start:0] last-of-type:[--media-chapter-inset-end:0]",
              )}
              {...props}
            >
              <TimeSliderPrimitive.Track
                className={cn(
                  "absolute inset-x-0 isolate h-3.5 overflow-hidden rounded-4xl",
                  "before:clip-media-chapter-track-x before:absolute before:inset-y-0 before:rounded-4xl",
                  "before:bg-(--media-slider-track-color) forced-colors:before:forced-color-adjust-none",
                  "forced-colors:before:border forced-colors:before:border-solid forced-colors:before:border-[CanvasText]",
                )}
              >
                <TimeSliderPrimitive.Buffer
                  className={cn(
                    "clip-media-x-[--media-slider-buffer] absolute inset-y-0",
                    "bg-(--media-slider-buffer-color)",
                    "forced-colors:opacity-100! forced-colors:forced-color-adjust-none",
                    "forced-colors:bg-[repeating-linear-gradient(135deg,var(--media-slider-buffer-color)_0px,var(--media-slider-buffer-color)_1px,var(--media-slider-track-color)_1px,var(--media-slider-track-color)_3px)]",
                  )}
                />
                <TimeSliderPrimitive.Fill
                  className={cn(
                    "clip-media-x-[--media-slider-fill] absolute inset-y-0 bg-(--media-slider-fill-color) forced-colors:forced-color-adjust-none",
                    "group-data-dragging/slider:clip-media-x-[--media-slider-pointer]",
                  )}
                />
              </TimeSliderPrimitive.Track>
            </div>
          )}
        ></TimeSliderPrimitive.Chapters>
        <TimeSliderPrimitive.Thumb
          className={cn(
            "ring-ring/50 absolute left-(--media-slider-fill,0%) size-5 transform-[translateX(-50%)] rounded-4xl border border-(--media-slider-thumb-border-color) bg-(--media-slider-thumb-color) shadow-sm transition-colors hover:ring-4 focus-visible:ring-4",
            "group-data-dragging/slider:left-(--media-slider-pointer)",
            "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
            "forced-colors:forced-color-adjust-none",
          )}
        />

        <TimeSliderPrimitive.Preview
          className={cn(
            "pointer-events-none bottom-full grid max-w-39 origin-bottom justify-items-center gap-1",
            "blur-media-hidden-popup transition-media-popup transform-[scale(var(--media-hidden-popup-scale))] opacity-0 group-data-disabled/slider:hidden motion-reduce:transition-none",
            "group-data-pointing/slider:transform-none group-data-pointing/slider:opacity-100 group-data-pointing/slider:filter-none",
            "group-data-dragging/slider:transform-none group-data-dragging/slider:opacity-100 group-data-dragging/slider:filter-none",
            "group-has-focus-visible/slider:transform-none group-has-focus-visible/slider:opacity-100 group-has-focus-visible/slider:filter-none",
          )}
        >
          <SliderPrimitive.Thumbnail.Root
            className={
              "block max-w-39 overflow-hidden rounded-md bg-[rgba(0,0,0,0.5)] shadow-lg"
            }
          >
            <SliderPrimitive.Thumbnail.Image
              render={renderThumbnail}
              className={"block"}
            />
          </SliderPrimitive.Thumbnail.Root>
          <div
            className={cn(
              "flex w-full min-w-0 justify-center px-2",
              audio &&
                "bg-media-popover text-media-popover-foreground surface-media media-high-contrast:outline w-auto! rounded-md px-1.5! py-0.5 forced-colors:outline",
            )}
          >
            <div className={"flex max-w-full min-w-0 items-center gap-2"}>
              <TimeSliderPrimitive.Value
                className={"shrink-0 tabular-nums"}
                type="pointer"
              />
              <TimeSliderPrimitive.ChapterTitle
                className={"min-w-0 truncate opacity-70 empty:hidden"}
              />
            </div>
          </div>
        </TimeSliderPrimitive.Preview>
      </TimeSliderPrimitive.Root>
    </div>
  );
}

export interface ThumbnailSlot {
  /** Draws the storyboard frame in the slider preview in place of the one the skin renders. */
  renderThumbnail?: SliderPrimitive.Thumbnail.ImageProps["render"];
}
