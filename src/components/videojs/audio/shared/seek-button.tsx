// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { SeekButton as SeekButtonPrimitive } from "@videojs/react";
import { IconRewindBackward10, IconRewindForward10 } from "@tabler/icons-react";

import { cn, resolveClassName } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";
import { ButtonTooltip } from "./tooltip";
import type { ClassValue } from "cn";

/**
 * Skips playback by a fixed amount. `seconds` has to match the arrow-key hotkey the skin registers, or the engine will
 * not mirror `aria-keyshortcuts` onto the button.
 */
export function SeekButton({
  className,
  iconClassName,
  seconds,
  tooltip = true,
}: {
  className?: ClassValue;
  iconClassName?: ClassValue;
  seconds: -10 | 10;
  tooltip?: boolean;
}) {
  const backward = seconds < 0;
  const Icon = backward ? IconRewindBackward10 : IconRewindForward10;

  return (
    <ButtonTooltip disabled={!tooltip}>
      <SeekButtonPrimitive
        render={<Button />}
        className={(state) => cn(resolveClassName(className, state))}
        seconds={seconds}
      >
        <Icon
          aria-hidden
          className={cn("col-start-1 row-start-1 size-4.5", iconClassName)}
        />
      </SeekButtonPrimitive>
    </ButtonTooltip>
  );
}
