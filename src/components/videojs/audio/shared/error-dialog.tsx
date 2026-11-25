// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ErrorDialog as ErrorDialogPrimitive } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

import { Button } from "../../video/shared/button";

export function ErrorDialog() {
  return (
    <ErrorDialogPrimitive.Root>
      <ErrorDialogPrimitive.Backdrop
        className={cn(
          "absolute inset-0 z-40 bg-[rgba(0,0,0,0.75)] not-data-open:hidden data-[scope=document]:fixed",
          "duration-media-slower media-transitioning:opacity-0 data-ending-style:duration-media-base transition-opacity ease-out",
        )}
      />
      <ErrorDialogPrimitive.Popup
        className={cn(
          "bg-media-popover text-media-popover-foreground absolute top-1/2 left-1/2 z-50 grid max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-80 transform-[translate(-50%,-50%)] gap-3 overflow-auto rounded-lg p-5 not-data-open:hidden",
          "data-[scope=document]:fixed data-[scope=document]:max-h-[calc(100dvh-2rem)]",
          "duration-media-slower media-transitioning:scale-media-hidden-popup media-transitioning:opacity-0 data-ending-style:duration-media-base transition-[opacity,scale] ease-out",
          "focus-visible:outline-media-ring outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
          "media-high-contrast:border media-high-contrast:border-solid media-high-contrast:border-current forced-colors:border forced-colors:border-solid forced-colors:border-[CanvasText]",
        )}
      >
        <ErrorDialogPrimitive.Title className={"text-lg font-bold"} />
        <ErrorDialogPrimitive.Description
          className={"text-[calc(var(--media-spacing)*3.5)]"}
        />
        <ErrorDialogPrimitive.Close
          render={<Button />}
          className={
            "h-8 w-auto justify-self-end border! border-solid border-current px-3"
          }
        />
      </ErrorDialogPrimitive.Popup>
    </ErrorDialogPrimitive.Root>
  );
}
