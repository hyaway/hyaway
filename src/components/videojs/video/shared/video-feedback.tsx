// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  BufferingIndicator as BufferingIndicatorPrimitive,
  Poster as PosterPrimitive,
} from "@videojs/react";
import { Spinner } from "@/components/ui-primitives/spinner";

export function Poster({
  renderImage,
}: { renderImage?: PosterPrimitive.ImageProps["render"] } = {}) {
  return (
    <PosterPrimitive.Root
      className={
        "pointer-events-none absolute inset-0 size-full not-data-visible:hidden"
      }
    >
      <PosterPrimitive.Image
        render={renderImage}
        className={
          "object-media size-full [&:not([src]):not([srcset])]:invisible"
        }
      />
    </PosterPrimitive.Root>
  );
}

export function BufferingIndicator() {
  return (
    <BufferingIndicatorPrimitive
      className={
        "pointer-events-none absolute inset-0 z-20 grid place-items-center not-data-visible:hidden not-data-visible:[--media-spinner-animation:none]"
      }
    >
      <Spinner
        className={
          "size-7 animate-[var(--media-spinner-animation,spin_1s_linear_infinite)] motion-reduce:animate-none"
        }
        aria-hidden
        role={undefined}
        aria-label={undefined}
      />
    </BufferingIndicatorPrimitive>
  );
}
