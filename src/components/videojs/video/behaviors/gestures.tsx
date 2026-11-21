// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Gesture, useDoubleTapGesture } from "@videojs/react";

export interface VideoGesturesProps {
  disabled?: boolean | undefined;
  onFullscreenToggle?: () => void;
}

export function VideoGestures({
  disabled = false,
  onFullscreenToggle,
}: VideoGesturesProps = {}) {
  useDoubleTapGesture(() => onFullscreenToggle?.(), {
    region: "center",
    disabled: disabled || !onFullscreenToggle,
  });
  return (
    <>
      <Gesture
        disabled={disabled}
        type="tap"
        action="togglePaused"
        pointer="mouse"
        region="center"
      />
      <Gesture
        disabled={disabled}
        type="tap"
        action="toggleControls"
        pointer="touch"
      />
      <Gesture
        disabled={disabled}
        type="doubletap"
        action="seekStep"
        region="left"
      />
      <Gesture
        disabled={disabled || !!onFullscreenToggle}
        type="doubletap"
        action="toggleFullscreen"
        region="center"
      />
      <Gesture
        disabled={disabled}
        type="doubletap"
        action="seekStep"
        region="right"
      />
    </>
  );
}
