// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MediaSwipeBoundary } from "./media-swipe-card";
import { VideoViewer } from "./video-viewer";
import { AudioViewer } from "./audio-viewer";
import { ImageViewer } from "./image-viewer";
import type { CSSProperties, ReactNode } from "react";
import type * as MotionModule from "motion/react";
import {
  useFileViewerSettingsActions,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";

vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<typeof MotionModule>()),
  animate: (
    value: MotionModule.MotionValue<number>,
    target: number,
    options: { duration: number; onComplete?: () => void },
  ) => {
    const timer = setTimeout(() => {
      value.set(target);
      options.onComplete?.();
    }, options.duration * 1000);
    return { stop: () => clearTimeout(timer) };
  },
}));

vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: undefined, isError: false }),
}));
vi.mock("@/hooks/use-url-with-api-key", () => {
  const media = () => ({
    url: "/preview.png",
    onLoad: vi.fn(),
    onError: vi.fn(),
  });
  return {
    useFullFileIdUrl: media,
    useRenderFileIdUrl: media,
    useThumbnailUrl: media,
    RenderFormat: { WEBP: 33 },
  };
});
vi.mock("@vidstack/react", () => ({
  MediaPlayer: ({
    children,
    onCanPlay,
    className,
  }: {
    children: ReactNode;
    onCanPlay: () => void;
    className?: string;
  }) => (
    <div
      data-testid="player"
      className={className}
      onCanPlayCapture={onCanPlay}
    >
      {children}
    </div>
  ),
  MediaProvider: ({
    mediaProps,
  }: {
    mediaProps?: { style?: CSSProperties };
  }) => <div data-testid="media" style={mediaProps?.style} />,
  useMediaPlayer: () => null,
  useMediaState: () => false,
  useMediaProvider: () => null,
  isVideoProvider: () => false,
  Tooltip: {
    Root: ({ children }: { children: ReactNode }) => children,
    Trigger: ({ children }: { children: ReactNode }) => children,
    Content: () => null,
  },
}));
vi.mock("@vidstack/react/player/layouts/default", () => {
  const Layout = ({
    slots,
  }: {
    slots?: { beforeFullscreenButton?: ReactNode };
  }) => (
    <div data-testid="layout">
      <div className="vds-controls" data-testid="controls">
        <div
          className="vds-slider"
          role="slider"
          tabIndex={0}
          aria-label="Seek"
        />
        <button type="button">Play</button>
        {slots?.beforeFullscreenButton}
      </div>
    </div>
  );
  return {
    DefaultVideoLayout: Layout,
    DefaultAudioLayout: Layout,
    defaultLayoutIcons: {},
  };
});

let viewerSettings: ReturnType<typeof useFileViewerSettingsActions>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  viewerSettings = renderHook(useFileViewerSettingsActions).result.current;
  act(() => viewerSettings.reset());
});
afterEach(() => {
  cleanup();
  act(() => viewerSettings.reset());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function viewer(
  kind: "video" | "audio",
  fileId: number,
  navigate: (id: number) => Promise<void>,
) {
  const Viewer = kind === "video" ? VideoViewer : AudioViewer;
  return (
    <MediaSwipeBoundary
      fileId={fileId}
      fileUrl={`/${fileId}`}
      navigation={{
        previous: { fileId: fileId - 1 },
        next: { fileId: fileId + 1 },
        navigate,
      }}
    >
      <Viewer
        fileId={fileId}
        fileUrl={`/${fileId}`}
        mime={kind === "video" ? "video/mp4" : "audio/mpeg"}
        width={640}
        height={360}
        onLoad={vi.fn()}
        onError={vi.fn()}
      >
        <div data-testid="ratings">Ratings</div>
      </Viewer>
    </MediaSwipeBoundary>
  );
}

function mouseDrag(target: Element, end = false) {
  fireEvent.mouseDown(target, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 120, clientY: 125, buttons: 1 });
  if (end) fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
}

test.each(["video", "audio"] as const)(
  "moves the entire %s card, including controls and ratings, and only navigates on release",
  async (kind) => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(viewer(kind, 42, navigate));
    fireEvent.canPlay(screen.getByTestId("player"));
    mouseDrag(screen.getByTestId("media"));
    const card = container.querySelector("[data-swipe-card]");
    expect(card?.contains(screen.getByTestId("controls"))).toBe(true);
    expect(card?.contains(screen.getByTestId("ratings"))).toBe(true);
    expect(container.querySelectorAll("[data-swipe-preview]")).toHaveLength(1);
    const preview = container.querySelector<HTMLElement>(
      "[data-swipe-preview]",
    );
    expect(preview?.className).toContain("absolute inset-0");
    expect(preview?.className).not.toMatch(/rounded|shadow|inset-ring/);
    expect(preview?.style.transform).toBe("scale(0.95)");
    expect(preview?.querySelector("img")?.style.transform).toBe("");
    const backdrop = container.querySelector<HTMLElement>(
      "[data-swipe-backdrop]",
    );
    expect(preview?.parentElement).toBe(backdrop);
    expect(backdrop?.style.transform).toBe("");
    expect(screen.queryByText("Next", { exact: true })).toBeNull();
    expect(card?.querySelector(".bg-primary\\/15")).toBeNull();
    expect(
      card
        ?.querySelector("[data-swipe-tint]")
        ?.classList.contains("bg-primary/5"),
    ).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  },
);

test.each(["video", "audio"] as const)(
  "does not turn %s seek gestures into navigation",
  async (kind) => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(viewer(kind, 42, navigate));
    fireEvent.canPlay(screen.getByTestId("player"));
    const seek = screen.getByRole("slider");
    mouseDrag(seek, true);
    fireEvent.touchStart(seek, {
      touches: [{ clientX: 250, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchMove(seek, {
      touches: [{ clientX: 100, clientY: 100, identifier: 1 }],
    });
    fireEvent.touchEnd(seek, {
      touches: [],
      changedTouches: [{ clientX: 100, clientY: 100, identifier: 1 }],
    });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(container.querySelector("[data-swipe-preview]")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
  },
);

test("keeps the incoming card visible while changing media type until the new player is ready", async () => {
  const navigate = vi.fn().mockResolvedValue(undefined);
  const { container, rerender } = render(viewer("video", 42, navigate));
  fireEvent.canPlay(screen.getByTestId("player"));
  mouseDrag(screen.getByTestId("media"), true);
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  rerender(viewer("audio", 43, navigate));
  expect(container.querySelector('[data-swipe-preview="43"]')).not.toBeNull();
  expect(container.querySelector('[data-swipe-backdrop="43"]')).not.toBeNull();
  fireEvent.canPlay(screen.getByTestId("player"));
  expect(container.querySelector("[data-swipe-preview]")).toBeNull();
  expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
  expect(container.querySelector("[data-swipe-tint]")).toBeNull();
  expect(
    container.querySelector<HTMLElement>("[data-swipe-card]")?.style.opacity,
  ).toBe("");
});

test("matches video preview sizing when toggling natural size and zoom-to-fill", () => {
  const { container } = render(
    viewer("video", 42, vi.fn().mockResolvedValue(undefined)),
  );
  const media = screen.getByTestId("media");
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("360px");
  expect(
    container
      .querySelector("[data-swipe-card]")
      ?.classList.contains("bg-black"),
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Zoom to fill" }));
  expect(media.style.width).toBe("100%");
  expect(media.style.height).toBe("100%");
  fireEvent.click(screen.getByRole("button", { name: "Fit to container" }));
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("360px");
});

test("reveals audio controls when ready and hides them again for the next source", () => {
  const navigate = vi.fn().mockResolvedValue(undefined);
  const { container, rerender } = render(viewer("audio", 42, navigate));
  expect(
    container
      .querySelector("[data-audio-controls]")
      ?.getAttribute("aria-hidden"),
  ).toBe("true");
  fireEvent.canPlay(screen.getByTestId("player"));
  expect(
    container
      .querySelector("[data-audio-controls]")
      ?.getAttribute("aria-hidden"),
  ).toBe("false");
  rerender(viewer("audio", 43, navigate));
  expect(
    container
      .querySelector("[data-audio-controls]")
      ?.getAttribute("aria-hidden"),
  ).toBe("true");
  fireEvent.canPlay(screen.getByTestId("player"));
  expect(
    container
      .querySelector("[data-audio-controls]")
      ?.getAttribute("aria-hidden"),
  ).toBe("false");
});

test("preserves the viewer's background choice from image to audio and back", () => {
  act(() => {
    viewerSettings.setImageBackground("checkerboard");
    viewerSettings.setFillCanvasBackground(true);
  });
  const onLoad = vi.fn();
  const onError = vi.fn();
  const blurhash = "LEHV6nWB2yk8pyo0adR*.7kCMdnj";
  const renderMedia = (kind: "image" | "audio") => {
    const fileId = kind === "image" ? 42 : 43;
    return (
      <MediaSwipeBoundary fileId={fileId} fileUrl={`/${fileId}`}>
        {kind === "image" ? (
          <ImageViewer
            fileId={fileId}
            fileUrl={`/${fileId}`}
            blurhash={blurhash}
            onLoad={onLoad}
            onError={onError}
          />
        ) : (
          <AudioViewer
            fileId={fileId}
            fileUrl={`/${fileId}`}
            mime="audio/mpeg"
            blurhash={blurhash}
            onLoad={onLoad}
            onError={onError}
          />
        )}
      </MediaSwipeBoundary>
    );
  };
  const { container, rerender } = render(renderMedia("image"));
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "b" });
  expect(
    container.querySelector<HTMLElement>("[data-swipe-card]")?.style
      .backgroundColor,
  ).not.toBe("");
  rerender(renderMedia("audio"));
  expect(
    container.querySelector<HTMLElement>("[data-audio-artwork-layout]")?.style
      .backgroundColor,
  ).not.toBe("");
  rerender(renderMedia("image"));
  fireEvent.load(screen.getByAltText("File 42"));
  expect(
    container.querySelector<HTMLElement>("[data-swipe-card]")?.style
      .backgroundColor,
  ).not.toBe("");
  expect(container.querySelector("[data-swipe-card]")?.className).not.toContain(
    "checkerboard",
  );
  const { result } = renderHook(useImageBackground);
  expect(result.current).toBe("checkerboard");
  act(() => viewerSettings.setImageBackground("solid"));
  expect(
    container.querySelector<HTMLElement>("[data-swipe-card]")?.style
      .backgroundColor,
  ).toBe("");
});
