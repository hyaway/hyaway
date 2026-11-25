// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Controls } from "@videojs/react";

import { ControlsContent } from "./shared/controls";
import { PlaybackRatePopover } from "./shared/playback-rate-popover";
import { SeekButton } from "./shared/seek-button";
import type { ThumbnailSlot } from "../video/shared/time-slider";
import type { ReactNode } from "react";

export function AudioControlsPlaceholder() {
  return (
    <div data-audio-controls-placeholder="" aria-hidden="true">
      <div className="media-lg:hidden flex justify-center py-3">
        <div className="media-max-360:size-11 size-14.5" />
      </div>
      <div className="px-2.5 py-2">
        <div className="h-6" />
        <div className="h-9 any-pointer-coarse:min-h-11" />
      </div>
    </div>
  );
}

export function AudioControls({
  renderThumbnail,
  actions,
  menu,
  quickActions,
  center = false,
}: ThumbnailSlot & {
  actions?: ReactNode;
  menu?: ReactNode;
  quickActions?: ReactNode;
  center?: boolean;
} = {}) {
  return (
    <Controls.Root visibility="always">
      <ControlsContent
        audio
        center={center}
        rate={menu ? undefined : <PlaybackRatePopover />}
        menu={menu}
        quickActions={quickActions}
        renderThumbnail={renderThumbnail}
        actions={actions}
        seekBackward={
          <SeekButton
            className={
              center ? "media-lg:size-9! size-11!" : "media-sm:grid hidden"
            }
            seconds={-10}
          />
        }
        seekForward={
          <SeekButton
            className={
              center ? "media-lg:size-9! size-11!" : "media-sm:grid hidden"
            }
            seconds={10}
          />
        }
      />
    </Controls.Root>
  );
}
