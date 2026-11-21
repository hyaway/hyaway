// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { selectFullscreen, usePlayer } from "@videojs/react";
import { AudioSkin } from "@/components/videojs/audio/skin";
import {
  AudioControls,
  AudioControlsPlaceholder,
} from "@/components/videojs/audio/controls";
import { FullscreenMenuItem } from "@/components/videojs/video/shared/screen-controls";
import { SettingsMenu } from "@/components/videojs/video/shared/settings-menu";
import { MediaTheaterButton } from "./media-theater-button";
import { MediaFullscreenButton } from "./media-fullscreen-button";
import { AudioPlayerLayout } from "./audio-player-layout";
import type { ReactNode } from "react";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

export function AudioViewerPreview({
  fileId,
  blurhash,
  imageBackground,
  fillCanvasBackground,
}: {
  fileId: number;
  blurhash?: string;
  imageBackground?: ImageBackground;
  fillCanvasBackground?: boolean;
}) {
  return (
    <div
      className="media-skin font-media text-media @container/media-root relative h-full w-full [--spacing:var(--media-spacing)]"
      data-theme="compat"
      data-preset="audio"
    >
      <AudioPlayerLayout
        fileId={fileId}
        blurhash={blurhash}
        controlsVisible={false}
        imageBackground={imageBackground}
        fillCanvasBackground={fillCanvasBackground}
        stackControls
      >
        <AudioControlsPlaceholder />
      </AudioPlayerLayout>
    </div>
  );
}

export function AudioViewerLayout({
  children,
  fileId,
  blurhash,
  controlsVisible,
  imageBackground,
  isTheater,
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
