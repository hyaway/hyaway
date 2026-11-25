// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { PlayButton as PlayButtonPrimitive } from "@videojs/react";
import {
  IconPlayerPauseFilled as PauseIconPrimitive,
  IconPlayerPlayFilled as PlayIconPrimitive,
  IconRotateClockwise as RestartIconPrimitive,
} from "@tabler/icons-react";

import { cn, resolveClassName } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";
import { ButtonTooltip } from "./tooltip";
import type { ClassValue } from "cn";

export function PlayButton({
  className,
  iconClassName,
  tooltip = true,
  ...props
}: PlayButtonPrimitive.Props & {
  iconClassName?: ClassValue;
  tooltip?: boolean;
} = {}) {
  return (
    <ButtonTooltip disabled={!tooltip}>
      <PlayButtonPrimitive
        render={<Button />}
        className={(state) =>
          cn("group/play", resolveClassName(className, state))
        }
        {...props}
      >
        <RestartIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 hidden size-4.5",
            "group-data-ended/play:block",
            iconClassName,
          )}
        />
        <PlayIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 hidden size-4.5",
            "group-not-data-ended/play:group-data-paused/play:block",
            "group-not-data-ended/play:group-not-data-started/play:block",
            iconClassName,
          )}
        />
        <PauseIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 hidden size-4.5",
            "group-data-started/play:group-not-data-paused/play:group-not-data-ended/play:block",
            iconClassName,
          )}
        />
      </PlayButtonPrimitive>
    </ButtonTooltip>
  );
}
