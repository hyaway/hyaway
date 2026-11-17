// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import { useMediaState } from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import { VidstackZoomButton } from "./vidstack-zoom-button";
import { VidstackTheaterButton } from "./vidstack-theater-button";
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
}: {
  zoomFill: boolean;
  isTheater: boolean;
  onZoomToggle?: () => void;
  onTheaterToggle?: () => void;
  activeTheme: "light" | "dark" | "system";
  quickActions?: ReactNode | ((immersive: boolean) => ReactNode);
  noGestures?: boolean;
  noScrubGesture?: boolean;
}) {
  const isFullscreen = useMediaState("fullscreen");
  const slots = useMemo(
    () => ({
      beforeSettingsMenu:
        typeof quickActions === "function"
          ? quickActions(isTheater || isFullscreen)
          : quickActions,
      beforeFullscreenButton: (
        <>
          {onZoomToggle && (
            <VidstackZoomButton zoomFill={zoomFill} onToggle={onZoomToggle} />
          )}
          {onTheaterToggle && (
            <VidstackTheaterButton
              isTheater={isTheater}
              onToggle={onTheaterToggle}
            />
          )}
        </>
      ),
    }),
    [
      quickActions,
      isTheater,
      isFullscreen,
      onZoomToggle,
      zoomFill,
      onTheaterToggle,
    ],
  );
  return (
    <DefaultVideoLayout
      icons={defaultLayoutIcons}
      colorScheme={activeTheme}
      slots={slots}
      noGestures={noGestures}
      noScrubGesture={noScrubGesture}
    />
  );
}
