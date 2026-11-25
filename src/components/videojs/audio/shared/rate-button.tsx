// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { PlaybackRateButton as PlaybackRateButtonPrimitive } from "@videojs/react";
import { PlaybackRateRadioGroup } from "@videojs/react/ui/playback-rate-radio-group";

import { cn, resolveClassName } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";

export function PlaybackRateButton({
  className,
  ...props
}: PlaybackRateButtonPrimitive.Props = {}) {
  return (
    <PlaybackRateButtonPrimitive
      render={<Button />}
      className={(state) =>
        cn(
          "tabular-nums not-supports-[text-fit:shrink]:text-[length:min(1em,calc(4em/(var(--media-playback-rate-length,3)_+_1)))]",
          resolveClassName(className, state),
        )
      }
      {...props}
    >
      <PlaybackRateRadioGroup.Value
        className={
          "w-[80%] min-w-0 text-center whitespace-nowrap [text-fit:shrink]"
        }
      />
    </PlaybackRateButtonPrimitive>
  );
}
