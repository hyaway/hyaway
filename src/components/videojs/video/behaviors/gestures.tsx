// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Gesture, useDoubleTapGesture } from "@videojs/react";

export interface VideoGesturesProps {
  /** Disable playback gestures, but keep touch controls accessible. */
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
      <Gesture disabled={disabled} type="tap" action="togglePaused" />
      <Gesture
        disabled={!disabled}
        type="tap"
        action="toggleControls"
        pointer="touch"
      />
      <Gesture
        disabled={disabled}
        type="doubletap"
        action="seekStep"
        pointer="touch"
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
        pointer="touch"
        region="right"
      />
    </>
  );
}
