// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { AirPlayButton as AirPlayButtonPrimitive } from "@videojs/react";
import {
  IconDeviceTvFilled as AirPlayEnterIconPrimitive,
  IconDeviceTvOff as AirPlayExitIconPrimitive,
} from "@tabler/icons-react";

import { cn } from "@/lib/resolve-class-name";

import { Button } from "./button";
import { ButtonTooltip } from "./tooltip";
import type { ClassValue } from "cn";

export function AirPlayButton({
  popupClassName,
}: { popupClassName?: ClassValue } = {}) {
  return (
    <ButtonTooltip popupClassName={popupClassName}>
      <AirPlayButtonPrimitive render={<Button />} className={"group/airplay"}>
        <AirPlayEnterIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "group-data-[airplay-state=connected]/airplay:hidden",
          )}
        />
        <AirPlayExitIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "hidden group-data-[airplay-state=connected]/airplay:block",
          )}
        />
      </AirPlayButtonPrimitive>
    </ButtonTooltip>
  );
}
