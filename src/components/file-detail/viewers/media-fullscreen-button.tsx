// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconMaximize as FullscreenEnterIcon,
  IconMinimize as FullscreenExitIcon,
} from "@tabler/icons-react";
import { Button } from "@/components/videojs/video/shared/button";
import { ButtonTooltip } from "@/components/videojs/video/shared/tooltip";
import { MenuItem } from "@/components/videojs/video/shared/menu-item";

export function MediaFullscreenButton({
  fullscreen,
  onToggle,
  menuItem = false,
}: {
  fullscreen: boolean;
  onToggle: () => void;
  menuItem?: boolean;
}) {
  const label = fullscreen ? "Exit fullscreen" : "Enter fullscreen";
  if (menuItem)
    return (
      <MenuItem aria-label={label} onClick={onToggle}>
        {fullscreen ? (
          <FullscreenExitIcon className="size-4.5 shrink-0" aria-hidden />
        ) : (
          <FullscreenEnterIcon className="size-4.5 shrink-0" aria-hidden />
        )}
        <span>{label}</span>
      </MenuItem>
    );
  return (
    <ButtonTooltip label={label}>
      <Button
        type="button"
        aria-label={label}
        onClick={onToggle}
        aria-keyshortcuts="f"
      >
        {fullscreen ? (
          <FullscreenExitIcon className="size-media-icon" aria-hidden />
        ) : (
          <FullscreenEnterIcon className="size-media-icon" aria-hidden />
        )}
      </Button>
    </ButtonTooltip>
  );
}
