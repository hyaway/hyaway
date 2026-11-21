// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { useMediaState } from "@vidstack/react";
import {
  DefaultVideoLayout,
  DefaultVolumePopup,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import { VidstackZoomButton } from "./vidstack-zoom-button";
import { VidstackTheaterButton } from "./vidstack-theater-button";
import { VidstackVideoMenus } from "./vidstack-video-menus";
import "./vidstack-video-layout.css";
import type { DefaultVideoLayoutSlots } from "@vidstack/react/player/layouts/default";
import type { ReactNode } from "react";

export function VidstackVideoLayout({
  zoomFill,
  isTheater,
  onZoomToggle,
  onTheaterToggle,
  activeTheme,
  quickActions,
  noGestures,
  noScrubGesture,
  naturalWidth,
  naturalHeight,
}: {
  zoomFill: boolean;
  isTheater: boolean;
  onZoomToggle?: () => void;
  onTheaterToggle?: () => void;
  activeTheme: "light" | "dark" | "system";
  quickActions?: ReactNode | ((immersive: boolean) => ReactNode);
  noGestures?: boolean;
  noScrubGesture?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
}) {
  const isFullscreen = useMediaState("fullscreen");
  const slots = useMemo<DefaultVideoLayoutSlots>(() => {
    const quickActionsButton =
      typeof quickActions === "function"
        ? quickActions(isTheater || isFullscreen)
        : quickActions;
    const viewControls = (
      <>
        {onZoomToggle && (
          <VidstackZoomButton
            zoomFill={zoomFill}
            onToggle={onZoomToggle}
            naturalWidth={naturalWidth}
            naturalHeight={naturalHeight}
          />
        )}
        {onTheaterToggle && (
          <VidstackTheaterButton
            isTheater={isTheater}
            onToggle={onTheaterToggle}
          />
        )}
      </>
    );
    return {
      beforeSettingsMenu: quickActionsButton,
      beforeFullscreenButton: viewControls,
      airPlayButton: null,
      googleCastButton: null,
      settingsMenuItemsStart: <VidstackVideoMenus />,
      smallLayout: {
        topControlsGroupStart: (
          <>
            {quickActionsButton}
            <DefaultVolumePopup
              orientation="horizontal"
              tooltip="top"
              hideOnTouch={false}
            />
          </>
        ),
        beforeSettingsMenu: viewControls,
        beforeFullscreenButton: null,
        fullscreenButton: null,
        pipButton: null,
        muteButton: null,
        volumeSlider: null,
        captionButton: null,
      },
    };
  }, [
    quickActions,
    isTheater,
    isFullscreen,
    onZoomToggle,
    zoomFill,
    onTheaterToggle,
    naturalWidth,
    naturalHeight,
  ]);
  return (
    <DefaultVideoLayout
      className="hyaway-video-layout"
      icons={defaultLayoutIcons}
      colorScheme={activeTheme}
      slots={slots}
      noGestures={noGestures}
      noScrubGesture={noScrubGesture}
    />
  );
}
