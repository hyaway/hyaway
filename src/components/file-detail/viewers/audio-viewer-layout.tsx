// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { selectFullscreen, usePlayer } from "@videojs/react";
import { AudioSkin } from "@/components/videojs/audio/skin";
import { AudioControls } from "@/components/videojs/audio/controls";
import { FullscreenMenuItem } from "@/components/videojs/video/shared/screen-controls";
import { SettingsMenu } from "@/components/videojs/video/shared/settings-menu";
import { MediaTheaterButton } from "./media-theater-button";
import { MediaFullscreenButton } from "./media-fullscreen-button";
import { MediaLoopMenuItem } from "./media-loop-button";
import { AudioPlayerLayout } from "./audio-player-layout";
import type { ReactNode } from "react";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

export function AudioViewerLayout({
  children,
  fileId,
  blurhash,
  controlsVisible,
  imageBackground,
  isTheater,
  loop,
  onLoopToggle,
  onTheaterToggle,
  fullscreen,
  onFullscreenToggle,
  quickActions,
}: {
  children: ReactNode;
  fileId: number;
  blurhash?: string;
  controlsVisible: boolean;
  imageBackground?: ImageBackground;
  isTheater: boolean;
  loop: boolean;
  onLoopToggle?: () => void;
  onTheaterToggle?: () => void;
  fullscreen?: boolean;
  onFullscreenToggle?: () => void;
  quickActions?: ReactNode | ((immersive: boolean) => ReactNode);
}) {
  const nativeFullscreen = usePlayer(selectFullscreen)?.isFullscreen ?? false;
  const isFullscreen = fullscreen ?? nativeFullscreen;
  return (
    <AudioSkin controls={null} className="h-full! w-full bg-transparent">
      {children}
      <AudioPlayerLayout
        fileId={fileId}
        blurhash={blurhash}
        controlsVisible={controlsVisible}
        imageBackground={imageBackground}
        stackControls
      >
        <AudioControls
          center
          quickActions={
            typeof quickActions === "function"
              ? quickActions(isTheater || isFullscreen)
              : quickActions
          }
          actions={
            <>
              {onTheaterToggle && (
                <MediaTheaterButton
                  isTheater={isTheater}
                  onToggle={onTheaterToggle}
                />
              )}
            </>
          }
          menu={
            <SettingsMenu media="audio">
              {onLoopToggle && (
                <MediaLoopMenuItem loop={loop} onToggle={onLoopToggle} />
              )}
              {onFullscreenToggle ? (
                <MediaFullscreenButton
                  fullscreen={isFullscreen}
                  onToggle={onFullscreenToggle}
                  menuItem
                />
              ) : (
                <FullscreenMenuItem />
              )}
            </SettingsMenu>
          }
        />
      </AudioPlayerLayout>
    </AudioSkin>
  );
}
