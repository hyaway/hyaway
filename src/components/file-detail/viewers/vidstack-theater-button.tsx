// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Tooltip, useMediaPlayer, useMediaState } from "@vidstack/react";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import { toast } from "sonner";

export function VidstackTheaterButton({
  isTheater,
  onToggle,
  menuItem = false,
}: {
  isTheater: boolean;
  onToggle: () => void;
  menuItem?: boolean;
}) {
  const player = useMediaPlayer();
  const fullscreen = useMediaState("fullscreen");
  const toggleTheater = () => {
    if (fullscreen && player) {
      void player
        .exitFullscreen()
        .then(onToggle)
        .catch((error: unknown) => {
          toast.error("Could not exit fullscreen", {
            description: error instanceof Error ? error.message : String(error),
          });
        });
    } else {
      onToggle();
    }
  };
  const label = isTheater ? "Exit theater mode" : "Enter theater mode";
  const button = (
    <button
      type="button"
      className={menuItem ? "vds-menu-item" : "vds-button"}
      onPointerUp={(event) => {
        if (event.button === 0 && !event.defaultPrevented) toggleTheater();
      }}
      onClick={(event) => {
        // Tooltips cancel touch compatibility clicks, but not pointerup.
        if (event.detail === 0) toggleTheater();
      }}
      aria-label={label}
      aria-pressed={isTheater}
    >
      {isTheater ? (
        <IconArrowsMinimize
          className={menuItem ? "vds-icon" : "size-6.5"}
          aria-hidden
        />
      ) : (
        <IconArrowsMaximize
          className={menuItem ? "vds-icon" : "size-6.5"}
          aria-hidden
        />
      )}
      {menuItem && <span className="vds-menu-item-label">{label}</span>}
    </button>
  );
  if (menuItem) return button;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Content className="vds-tooltip-content" placement="top">
        {label}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}
