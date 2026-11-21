// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Controls } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { SeekButton } from "./shared/seek-button";
import { SettingsMenu } from "./shared/settings-menu";
import { ScreenMenuItems } from "./shared/screen-controls";
import { VideoControlsContent } from "./shared/video-controls";
import type { ThumbnailSlot } from "./shared/time-slider";
import type { ReactNode } from "react";

export function VideoControls({
  renderThumbnail,
  quickActions,
  viewControls,
  overflowControls,
  fullscreenButton,
}: ThumbnailSlot & {
  quickActions?: ReactNode;
  viewControls?: ReactNode;
  overflowControls?: ReactNode;
  fullscreenButton?: ReactNode;
} = {}) {
  return (
    <Controls.Root>
      <VideoControlsContent
        center
        menu={
          <SettingsMenu>
            {overflowControls}
            <ScreenMenuItems fullscreenButton={fullscreenButton} />
          </SettingsMenu>
        }
        renderThumbnail={renderThumbnail}
        quickActions={quickActions}
        viewControls={viewControls}
        seekBackward={
          <SeekButton
            className={cn(
              "media-high-contrast:bg-media-background! bg-[rgba(0,0,0,0.4)]! forced-colors:bg-[ButtonFace]!",
              "hover:bg-[rgba(0,0,0,0.6)]! focus-visible:bg-[rgba(0,0,0,0.6)]! aria-expanded:bg-[rgba(0,0,0,0.6)]!",
              "media-high-contrast:hover:bg-media-foreground! media-high-contrast:focus-visible:bg-media-foreground! media-high-contrast:aria-expanded:bg-media-foreground!",
              "forced-colors:hover:bg-[Highlight]! forced-colors:focus-visible:bg-[Highlight]! forced-colors:aria-expanded:bg-[Highlight]!",
              "media-max-360:hidden! hidden size-9! group-not-data-started/controls:hidden! pointer-fine:grid",
            )}
            iconClassName={"size-4.5"}
            seconds={-10}
            tooltip={false}
          />
        }
        seekForward={
          <SeekButton
            className={cn(
              "media-high-contrast:bg-media-background! bg-[rgba(0,0,0,0.4)]! forced-colors:bg-[ButtonFace]!",
              "hover:bg-[rgba(0,0,0,0.6)]! focus-visible:bg-[rgba(0,0,0,0.6)]! aria-expanded:bg-[rgba(0,0,0,0.6)]!",
              "media-high-contrast:hover:bg-media-foreground! media-high-contrast:focus-visible:bg-media-foreground! media-high-contrast:aria-expanded:bg-media-foreground!",
              "forced-colors:hover:bg-[Highlight]! forced-colors:focus-visible:bg-[Highlight]! forced-colors:aria-expanded:bg-[Highlight]!",
              "media-max-360:hidden! hidden size-9! group-not-data-started/controls:hidden! pointer-fine:grid",
            )}
            iconClassName={"size-4.5"}
            seconds={10}
            tooltip={false}
          />
        }
      />
    </Controls.Root>
  );
}
