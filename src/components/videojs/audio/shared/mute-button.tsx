// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { MuteButton as MuteButtonPrimitive } from "@videojs/react";
import {
  IconVolume as VolumeHighIconPrimitive,
  IconVolumeOff as VolumeOffIconPrimitive,
} from "@tabler/icons-react";

import { cn, resolveClassName } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";

export function MuteButton({
  className,
  ...props
}: MuteButtonPrimitive.Props = {}) {
  return (
    <MuteButtonPrimitive
      render={<Button />}
      className={(state) =>
        cn("group/mute", resolveClassName(className, state))
      }
      {...props}
    >
      <VolumeOffIconPrimitive
        aria-hidden
        className={cn(
          "col-start-1 row-start-1 size-4.5",
          "hidden group-data-muted/mute:block",
        )}
      />
      <VolumeHighIconPrimitive
        aria-hidden
        className={cn(
          "col-start-1 row-start-1 size-4.5",
          "hidden group-not-data-muted/mute:block",
        )}
      />
    </MuteButtonPrimitive>
  );
}
