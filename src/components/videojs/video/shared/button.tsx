// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { cn } from "@/lib/resolve-class-name";
import { Button as AppButton } from "@/components/ui-primitives/button";
import type { ComponentProps } from "react";

export type ButtonProps = ComponentProps<"button">;

export function Button({ className, ...props }: ButtonProps) {
  return (
    <AppButton
      variant="ghost"
      size="icon-sm"
      className={cn(
        "duration-media-base grid cursor-pointer place-items-center border-0 bg-transparent p-0 text-inherit transition-[background-color,filter] ease-out any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11",
        "hover:bg-(--media-button-highlight) hover:text-inherit focus-visible:bg-(--media-button-highlight) aria-expanded:bg-(--media-button-highlight) aria-expanded:text-inherit dark:hover:bg-(--media-button-highlight)",
        "focus-visible:outline-media-ring focus-visible:outline-2 focus-visible:outline-offset-2",
        "outline-none disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 motion-reduce:transition-none",
        "media-high-contrast:hover:bg-media-foreground media-high-contrast:hover:text-media-background media-high-contrast:focus-visible:bg-media-foreground media-high-contrast:focus-visible:text-media-background",
        "media-high-contrast:aria-expanded:bg-media-foreground media-high-contrast:aria-expanded:text-media-background",
        "forced-colors:border forced-colors:border-solid forced-colors:border-[ButtonText] forced-colors:bg-[ButtonFace] forced-colors:text-[ButtonText]",
        "forced-colors:forced-color-adjust-none",
        "forced-colors:hover:bg-[Highlight] forced-colors:hover:text-[HighlightText] forced-colors:focus-visible:bg-[Highlight] forced-colors:focus-visible:text-[HighlightText]",
        "forced-colors:aria-disabled:text-[GrayText] forced-colors:aria-disabled:opacity-100 forced-colors:aria-expanded:bg-[Highlight] forced-colors:aria-expanded:text-[HighlightText]",
        "data-hidden:hidden",
        className,
      )}
      {...props}
    />
  );
}
