// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import "@/components/videojs/styles/audio/compat.css";
import { AudioPlayerLayout } from "./audio-player-layout";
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
        <div data-audio-controls-placeholder="" aria-hidden="true">
          <div className="media-lg:hidden flex justify-center py-3">
            <div className="media-max-360:size-11 size-14.5" />
          </div>
          <div className="px-2.5 py-2">
            <div className="h-6" />
            <div className="h-9 any-pointer-coarse:min-h-11" />
          </div>
        </div>
      </AudioPlayerLayout>
    </div>
  );
}
