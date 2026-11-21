// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Title as TitlePrimitive } from "@videojs/react";

import { cn } from "@/lib/resolve-class-name";

export function Title() {
  return (
    <TitlePrimitive
      className={cn(
        "media-max-3xs:hidden media-max-2xl:top-3.5 pointer-events-none absolute start-5 end-34 top-4 z-20 min-w-0 truncate text-[calc(var(--media-spacing)*4)] font-medium text-white",
        "media-high-contrast:bg-media-background forced-colors:z-40 forced-colors:bg-transparent! forced-colors:text-[CanvasText]",
        "duration-media-instant not-data-visible:duration-media-base transition-[opacity,transform] ease-out not-data-visible:opacity-0 motion-safe:not-data-visible:transform-[translateY(calc(var(--media-spacing)*-1))] motion-reduce:transition-none",
      )}
    />
  );
}
