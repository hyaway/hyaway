// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export function getPlayerMenuSideOffset(anchor: Element | null) {
  const timeline = anchor
    ?.closest(".media-skin")
    ?.querySelector(".media-time-slider");
  if (!anchor || !timeline) return 0;
  return (
    Math.max(
      0,
      anchor.getBoundingClientRect().top - timeline.getBoundingClientRect().top,
    ) + 4
  );
}
