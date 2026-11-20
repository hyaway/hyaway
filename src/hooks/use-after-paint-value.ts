// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { startTransition, useEffect, useState } from "react";

export function useAfterPaintValue<T>(value: T): T | null {
  const [deferredValue, setDeferredValue] = useState<T | null>(null);

  useEffect(() => {
    if (value === deferredValue) return;
    // A second frame leaves a paint opportunity before mounting secondary work.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        startTransition(() => setDeferredValue(() => value));
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [value, deferredValue]);

  return deferredValue;
}
