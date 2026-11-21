// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { selectFullscreen, usePlayer } from "@videojs/react";
import { IconArrowsMaximize, IconArrowsMinimize } from "@tabler/icons-react";
import { toast } from "sonner";
import { Button } from "@/components/videojs/video/shared/button";
import { ButtonTooltip } from "@/components/videojs/video/shared/tooltip";

export function MediaTheaterButton({
  isTheater,
  onToggle,
}: {
  isTheater: boolean;
  onToggle: () => void;
}) {
  const fullscreen = usePlayer(selectFullscreen);
  const toggleTheater = () => {
    if (fullscreen?.isFullscreen) {
      void fullscreen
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
  return (
    <ButtonTooltip label={label}>
      <Button
        type="button"
        onClick={toggleTheater}
        aria-label={label}
        aria-pressed={isTheater}
      >
        {isTheater ? (
          <IconArrowsMinimize className="size-media-icon" aria-hidden />
        ) : (
          <IconArrowsMaximize className="size-media-icon" aria-hidden />
        )}
      </Button>
    </ButtonTooltip>
  );
}
