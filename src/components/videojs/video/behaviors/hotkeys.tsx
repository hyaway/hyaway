// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Hotkey, useHotkey } from "@videojs/react";

import { PlaybackHotkeys } from "./playback-hotkeys";

export interface VideoHotkeysProps {
  disabled?: boolean | undefined;
  onFullscreenToggle?: () => void;
}

export function VideoHotkeys({
  disabled = false,
  onFullscreenToggle,
}: VideoHotkeysProps = {}) {
  useHotkey({
    keys: "f",
    action: "toggleFullscreen",
    disabled: disabled || !onFullscreenToggle,
    repeatable: false,
    onActivate: () => onFullscreenToggle?.(),
  });
  return (
    <>
      <PlaybackHotkeys disabled={disabled} />
      <Hotkey
        disabled={disabled || !!onFullscreenToggle}
        keys="f"
        action="toggleFullscreen"
      />
      <Hotkey disabled={disabled} keys="c" action="toggleSubtitles" />
      <Hotkey disabled={disabled} keys="i" action="togglePictureInPicture" />
    </>
  );
}
