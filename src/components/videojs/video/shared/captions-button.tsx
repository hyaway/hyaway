// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { CaptionsButton as CaptionsButtonPrimitive } from "@videojs/react";
import {
  IconSubtitlesOff as CaptionsOffIconPrimitive,
  IconSubtitles as CaptionsOnIconPrimitive,
} from "@tabler/icons-react";

import { cn, resolveClassName } from "@/lib/resolve-class-name";

import { Button } from "./button";
import { ButtonTooltip } from "./tooltip";

export function CaptionsToggle() {
  return (
    <ButtonTooltip>
      <CaptionsButton />
    </ButtonTooltip>
  );
}

export type CaptionsButtonProps = Omit<
  CaptionsButtonPrimitive.Props,
  "children"
>;

export function CaptionsButton({
  className,
  ...props
}: CaptionsButtonProps = {}) {
  return (
    <CaptionsButtonPrimitive
      render={<Button />}
      className={(state) =>
        cn(
          "group/captions media-max-3xs:hidden",
          resolveClassName(className, state),
        )
      }
      {...props}
    >
      <CaptionsOffIconPrimitive
        aria-hidden
        className={cn(
          "col-start-1 row-start-1 size-4.5",
          "group-data-active/captions:hidden",
        )}
      />
      <CaptionsOnIconPrimitive
        aria-hidden
        className={cn(
          "col-start-1 row-start-1 size-4.5",
          "hidden group-data-active/captions:block",
        )}
      />
    </CaptionsButtonPrimitive>
  );
}
