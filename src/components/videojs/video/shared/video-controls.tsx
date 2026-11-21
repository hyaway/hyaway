// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { CaptionsToggle } from "./captions-button";
import { ControlsContent } from "./controls";
import type { ControlsSlots } from "./controls";
import type { ReactNode } from "react";

export function VideoControlsContent({
  center = false,
  live = false,
  menu,
  renderThumbnail,
  seekBackward,
  seekForward,
  quickActions,
  viewControls,
}: ControlsSlots & {
  center?: boolean;
  live?: boolean;
  menu?: ReactNode;
  viewControls?: ReactNode;
} = {}) {
  return (
    <ControlsContent
      captions={!live && <CaptionsToggle />}
      center={center}
      live={live}
      menu={menu}
      renderThumbnail={renderThumbnail}
      seekBackward={seekBackward}
      seekForward={seekForward}
      quickActions={quickActions}
      viewControls={viewControls}
    />
  );
}
