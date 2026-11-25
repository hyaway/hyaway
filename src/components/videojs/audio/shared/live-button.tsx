// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { badgeText } from "@videojs/core/i18n/text/live";
import {
  LiveButton as LiveButtonPrimitive,
  Text as TextPrimitive,
} from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";

export function LiveButton() {
  return (
    <LiveButtonPrimitive
      render={<Button />}
      className={
        "group/live text-media-sm w-auto! grid-flow-col items-center gap-1.5 px-2.5! font-semibold tracking-wider uppercase"
      }
    >
      <div
        aria-hidden="true"
        className={cn(
          "rounded-media-pill duration-media-base inline-block size-2 shrink-0 bg-current opacity-40 transition-[background-color,opacity] ease-out motion-reduce:transition-none",
          "group-data-live-edge/live:bg-[#f43f5e] group-data-live-edge/live:opacity-100",
        )}
      />
      <TextPrimitive token={badgeText.key}>{badgeText.text}</TextPrimitive>
    </LiveButtonPrimitive>
  );
}
