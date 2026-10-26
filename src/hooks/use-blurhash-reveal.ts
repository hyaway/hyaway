// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";

export const BLURHASH_REVEAL_DURATION_MS = 100;

interface RevealState {
  source: string;
  cold: boolean | null;
  finished: boolean;
}

export function useBlurhashReveal({
  source,
  ready,
  imageRef,
  enabled,
}: {
  source: string;
  ready: boolean;
  imageRef: RefObject<HTMLImageElement | null>;
  enabled: boolean;
}) {
  const revealedImageRef = useRef<HTMLImageElement | null>(null);
  const [state, setState] = useState<RevealState>({
    source,
    cold: null,
    finished: false,
  });
  if (state.source !== source)
    setState({ source, cold: null, finished: false });
  const current = state.source === source ? state : null;
  const cold = current?.cold ?? null;

  useLayoutEffect(() => {
    if (ready) revealedImageRef.current = imageRef.current;
  }, [source, ready, imageRef]);

  useLayoutEffect(() => {
    if (cold !== null) return;
    const image = imageRef.current;
    setState({
      source,
      cold:
        enabled &&
        !ready &&
        !!image &&
        image !== revealedImageRef.current &&
        !(image.complete && image.naturalWidth > 0),
      finished: false,
    });
  }, [source, cold, enabled, ready, imageRef]);

  useEffect(() => {
    if (!ready || !cold || current?.finished) return;
    const timer = setTimeout(() => {
      setState((value) =>
        value.source === source ? { ...value, finished: true } : value,
      );
    }, BLURHASH_REVEAL_DURATION_MS);
    return () => clearTimeout(timer);
  }, [source, ready, cold, current?.finished]);

  const covering = enabled && !!cold && !current?.finished;
  return {
    visible: covering || (!ready && (!enabled || cold === null)),
    covering,
    fading: covering && ready,
  };
}
