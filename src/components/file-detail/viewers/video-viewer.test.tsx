// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VideoViewer } from "./video-viewer";
import { AudioViewer } from "./audio-viewer";
import type { ComponentProps, ReactNode } from "react";

const settings = vi.hoisted(() => ({
  autoPlay: true,
  sound: false,
  active: true,
}));
const ready = vi.fn();
const cancel = vi.fn();
vi.mock("@/stores/file-viewer-settings-store", () => ({
  useMediaAutoPlay: () => settings.autoPlay,
  useMediaStartWithSound: () => settings.sound,
}));
vi.mock("./media-swipe-card", () => ({
  useMediaSwipe: () => ({
    onReady: ready,
    swipe: { key: 1, isActiveCard: () => settings.active, cancel },
    videoZoomFill: false,
    setVideoZoomFill: vi.fn(),
    viewerMode: "inline",
    toggleTheater: vi.fn(),
    toggleFullscreen: vi.fn(),
  }),
  MediaSwipeViewport: ({ children }: { children: ReactNode }) => children,
  MediaSwipeSurface: ({ children }: { children: ReactNode }) => children,
  MediaSwipeUnderCard: () => null,
}));
vi.mock("@videojs/react/video", () => ({
  VideoPlayer: ({ children }: { children: ReactNode }) => children,
  Video: (props: ComponentProps<"video">) => <video {...props} />,
}));
vi.mock("@videojs/react/audio", () => ({
  Audio: (props: ComponentProps<"audio">) => <audio {...props} />,
}));
vi.mock("@/components/videojs/audio/player", () => ({
  AudioPlayer: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./video-player-layout", () => ({
  VideoPlayerLayout: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./audio-viewer-layout", () => ({
  AudioViewerLayout: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("./video-poster", () => ({ VideoPoster: () => null }));
beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(settings, { autoPlay: true, sound: false, active: true });
});
afterEach(cleanup);

test.each(["video", "audio"] as const)(
  "keeps the %s source and initial playback settings, and forwards native readiness",
  (kind) => {
    const Viewer = kind === "video" ? VideoViewer : AudioViewer;
    const onLoad = vi.fn();
    const props = {
      fileId: 42,
      fileUrl: "/get_files/file?file_id=42&test_key=fixture",
      mime: `${kind}/mp4`,
      onLoad,
      onError: vi.fn(),
    };
    const { container, rerender } = render(<Viewer {...props} />);
    const media = container.querySelector(kind);
    if (!media) throw new Error("Native media did not mount");
    expect(media.getAttribute("src")).toBe(props.fileUrl);
    expect(media.autoplay).toBe(true);
    expect(media.muted).toBe(true);
    expect(media.crossOrigin).toBe("anonymous");
    settings.autoPlay = false;
    settings.sound = true;
    rerender(<Viewer {...props} />);
    expect(media.autoplay).toBe(true);
    expect(media.muted).toBe(true);
    fireEvent.canPlay(media);
    expect(onLoad).toHaveBeenCalledOnce();
    expect(ready).toHaveBeenCalledOnce();
  },
);

test.each(["video", "audio"] as const)(
  "routes %s network/source failures to auth recovery but ignores outgoing cards",
  (kind) => {
    const Viewer = kind === "video" ? VideoViewer : AudioViewer;
    const onError = vi.fn();
    const { container } = render(
      <Viewer
        fileId={42}
        fileUrl="/media"
        mime={`${kind}/mp4`}
        onLoad={vi.fn()}
        onError={onError}
      />,
    );
    const media = container.querySelector(kind);
    if (!media) throw new Error("Native media did not mount");
    for (const code of [2, 4]) {
      Object.defineProperty(media, "error", {
        configurable: true,
        value: { code },
      });
      fireEvent.error(media);
    }
    expect(onError).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(2);
    settings.active = false;
    fireEvent.error(media);
    expect(onError).toHaveBeenCalledTimes(2);
    expect(cancel).toHaveBeenCalledTimes(2);
  },
);
