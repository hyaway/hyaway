// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Tooltip, useMediaPlayer, useMediaState } from "@vidstack/react";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import { toast } from "sonner";

export function VidstackTheaterButton({
  isTheater,
  onToggle,
}: {
  isTheater: boolean;
  onToggle: () => void;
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
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className="vds-button"
          onClick={toggleTheater}
          aria-label={isTheater ? "Exit theater mode" : "Theater mode"}
        >
          {isTheater ? (
            <IconArrowsMinimize className="size-6.5" />
          ) : (
            <IconArrowsMaximize className="size-6.5" />
          )}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Content className="vds-tooltip-content" placement="top">
        {isTheater ? "Exit theater" : "Theater"}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}
