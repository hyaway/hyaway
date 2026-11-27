// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useSyncExternalStore } from "react";

const STANDALONE_QUERY = "(display-mode: standalone)";

interface StandaloneNavigator extends Navigator {
  standalone?: boolean;
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  if ((window.navigator as StandaloneNavigator).standalone === true) {
    return true;
  }
  if (typeof window.matchMedia !== "function") return false;
  return window.matchMedia(STANDALONE_QUERY).matches;
}

function subscribeStandalonePwa(onStoreChange: () => void): () => void {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return () => {};
  }
  const mediaQuery = window.matchMedia(STANDALONE_QUERY);
  mediaQuery.addEventListener("change", onStoreChange);
  return () => mediaQuery.removeEventListener("change", onStoreChange);
}

export function useIsStandalonePwa(): boolean {
  return useSyncExternalStore(
    subscribeStandalonePwa,
    isStandalonePwa,
    () => false,
  );
}
