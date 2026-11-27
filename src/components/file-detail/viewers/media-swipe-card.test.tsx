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
import {
  useFileViewerSettingsActions,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";
import {
  MEDIA_SWIPE_INTENT_START,
  MEDIA_SWIPE_MAX_ROTATION,
  MEDIA_SWIPE_PIVOT_HEIGHT,
  MEDIA_SWIPE_TINT_MAX_OPACITY,
  SWIPE_CARD_DRAG_ELASTIC,
  SWIPE_CARD_GROWTH_EASING,
} from "@/lib/swipe-card-constants";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { isImageProjectFile } from "@/lib/mime-utils";
import { MediaSwipeBoundary } from "./media-swipe-card";
import { VideoViewer } from "./video-viewer";
import { AudioViewer } from "./audio-viewer";
import { ImageViewer } from "./image-viewer";
import { DeletedFileViewer } from "./deleted-file-viewer";
import type { CSSProperties, ComponentProps, ReactNode } from "react";
import type * as MotionModule from "motion/react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

const { queryMetadata } = vi.hoisted(() => ({
  queryMetadata: vi.fn<
    (fileId: number) => { data: FileMetadata | undefined; isError: boolean }
  >(() => ({ data: undefined, isError: false })),
}));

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
vi.mock("@/components/file-detail/ratings-overlay", () => ({
  RatingsOverlay: () => null,
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: queryMetadata,
}));
vi.mock("@/hooks/use-url-with-api-key", () => {
  const media = () => ({
    url: "/preview.png",
    onLoad: vi.fn(),
    onError: vi.fn(),
  });
  return {
    useFullFileIdUrl: () => ({ ...media(), url: "/full-preview.png" }),
    useImagePreviewUrl: () => ({ ...media(), url: "/full-preview.png" }),
    useRenderFileIdUrl: media,
    useThumbnailUrl: media,
    RenderFormat: { WEBP: 33 },
  };
});
vi.mock("@videojs/react", () => {
  const container = document.createElement("div");
  container.getBoundingClientRect = () => new DOMRect(0, 0, 1280, 720);
  return {
    selectFullscreen: (state: unknown) => state,
    usePlayer: () => ({ isFullscreen: false }),
    useMedia: () => null,
    useContainer: () => container,
  };
});
vi.mock("@videojs/react/video", () => ({
  VideoPlayer: ({ children }: { children: ReactNode }) => children,
  usePlayer: () => false,
  Video: ({
    onCanPlay,
    style,
  }: {
    onCanPlay: () => void;
    style?: CSSProperties;
  }) => <video data-testid="media" style={style} onCanPlay={onCanPlay} />,
}));
vi.mock("@videojs/react/audio", () => ({
  Audio: ({ onCanPlay }: { onCanPlay: () => void }) => (
    <audio data-testid="media" onCanPlay={onCanPlay} />
  ),
}));
vi.mock("@/components/videojs/audio/player", () => ({
  AudioPlayer: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/videojs/video/shared/tooltip", () => ({
  ButtonTooltip: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/videojs/video/shared/menu-item", () => ({
  MenuItem: (props: ComponentProps<"button">) => (
    <button {...props} role="menuitem" />
  ),
}));
vi.mock("@/components/videojs/video/shared/settings-menu", () => ({
  SettingsMenu: ({ children }: { children: ReactNode }) => (
    <>
      <button>Settings</button>
      <div role="menu">{children}</div>
    </>
  ),
}));
vi.mock("@videojs/react/extensions/google-cast", () => ({
  GoogleCast: () => null,
}));
vi.mock("@/components/videojs/video/skin", () => ({
  VideoSkin: ({
    children,
    quickActions,
    viewControls,
    overflowControls,
    fullscreenButton,
  }: {
    children?: ReactNode;
    quickActions?: ReactNode;
    viewControls?: ReactNode;
    overflowControls?: ReactNode;
    fullscreenButton?: ReactNode;
  }) => (
    <div data-testid="player">
      {children}
      <div className="video-controls" data-testid="controls">
        <div
          className="media-time-slider"
          role="slider"
          tabIndex={0}
          aria-label="Seek"
        />
        {quickActions}
        <button type="button">Play</button>
        {viewControls}
        <div role="menu">
          {overflowControls}
          {fullscreenButton}
        </div>
      </div>
    </div>
  ),
}));
vi.mock("@/components/videojs/audio/skin", () => ({
  AudioSkin: ({ children }: { children: ReactNode }) => (
    <div data-testid="player">{children}</div>
  ),
}));
vi.mock("@/components/videojs/audio/controls", () => ({
  AudioControlsPlaceholder: () => <div data-audio-controls-placeholder="" />,
  AudioControls: ({
    actions,
    menu,
    quickActions,
  }: {
    actions?: ReactNode;
    menu?: ReactNode;
    quickActions?: ReactNode;
  }) => (
    <div className="audio-controls" data-testid="controls">
      <div role="slider" tabIndex={0} aria-label="Seek" />
      {quickActions}
      <button type="button">Play</button>
      {actions}
      {menu}
    </div>
  ),
}));
vi.mock("@/components/videojs/video/shared/screen-controls", () => ({
  FullscreenButton: (props: ComponentProps<"button">) => <button {...props} />,
  FullscreenMenuItem: () => <button role="menuitem">Enter fullscreen</button>,
}));

let viewerSettings: ReturnType<typeof useFileViewerSettingsActions>;
const previewMetadata: FileMetadata = {
  file_id: 43,
  mime: "image/png",
  width: 800,
  height: 1200,
  blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "image",
  has_audio: false,
  hash: "test",
  num_frames: null,
  num_words: null,
  size: 1000,
};

beforeEach(() => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  queryMetadata.mockReset();
  queryMetadata.mockReturnValue({ data: undefined, isError: false });
  Object.defineProperty(document, "timeline", {
    configurable: true,
    value: { currentTime: 0 },
  });
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: () => {
      const animation = new EventTarget();
      const timer = setTimeout(
        () => animation.dispatchEvent(new Event("finish")),
        200,
      );
      return Object.assign(animation, { cancel: () => clearTimeout(timer) });
    },
  });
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
afterEach(async () => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
  Reflect.deleteProperty(document, "timeline");
  Reflect.deleteProperty(document, "fullscreenElement");
  Reflect.deleteProperty(document, "exitFullscreen");
  act(() => viewerSettings.reset());
  await act(() => vi.runOnlyPendingTimersAsync());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function viewer(
  kind: "video" | "audio",
  fileId: number,
  navigate: (id: number) => Promise<void>,
  withPreview = false,
) {
  const Viewer = kind === "video" ? VideoViewer : AudioViewer;
  return (
    <MediaSwipeBoundary
      fileId={fileId}
      fileUrl={`/${fileId}`}
      initialPreview={withPreview ? { fileId } : undefined}
      navigation={{
        previous: { fileId: fileId - 1 },
        next: { fileId: fileId + 1 },
        getAdjacent: (id, direction) => ({
          fileId: id + (direction === "previous" ? -1 : 1),
        }),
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

function mixedViewer(kind: "image" | "video" | "audio", fileId: number) {
  return (
    <MediaSwipeBoundary fileId={fileId} fileUrl={`/${fileId}`}>
      {kind === "image" ? (
        <ImageViewer
          fileId={fileId}
          fileUrl={`/${fileId}`}
          width={640}
          height={360}
          onLoad={vi.fn()}
          onError={vi.fn()}
        />
      ) : kind === "video" ? (
        <VideoViewer
          fileId={fileId}
          fileUrl={`/${fileId}`}
          mime="video/mp4"
          width={640}
          height={360}
          onLoad={vi.fn()}
          onError={vi.fn()}
        />
      ) : (
        <AudioViewer
          fileId={fileId}
          fileUrl={`/${fileId}`}
          mime="audio/mp3"
          onLoad={vi.fn()}
          onError={vi.fn()}
        />
      )}
    </MediaSwipeBoundary>
  );
}

const mediaTransitions = [
  ["image", "video"],
  ["video", "image"],
  ["image", "audio"],
  ["audio", "image"],
  ["video", "audio"],
  ["audio", "video"],
] as const;

test.each(["video", "audio"] as const)(
  "retains image expansion through %s navigation without changing the saved default",
  (kind) => {
    const { rerender } = render(mixedViewer("image", 42));
    fireEvent.click(screen.getByAltText("File 42"));
    expect(
      screen.getByAltText("File 42").classList.contains("max-h-full"),
    ).toBe(false);
    rerender(mixedViewer(kind, 43));
    rerender(mixedViewer("image", 44));
    expect(
      screen.getByAltText("File 44").classList.contains("max-h-full"),
    ).toBe(false);
    fireEvent.click(screen.getByAltText("File 44"));
    rerender(mixedViewer(kind, 45));
    rerender(mixedViewer("image", 46));
    expect(
      screen.getByAltText("File 46").classList.contains("max-h-full"),
    ).toBe(true);
    cleanup();
    render(mixedViewer("image", 47));
    expect(
      screen.getByAltText("File 47").classList.contains("max-h-full"),
    ).toBe(true);
  },
);

test.each(["image", "audio"] as const)(
  "retains video zoom through %s navigation without changing the saved default",
  (kind) => {
    const { rerender } = render(mixedViewer("video", 42));
    fireEvent.click(screen.getByRole("menuitem", { name: "Fit to viewer" }));
    expect(screen.getByTestId("media").style.width).toBe("100%");
    rerender(mixedViewer(kind, 43));
    rerender(mixedViewer("video", 44));
    expect(screen.getByTestId("media").style.width).toBe("100%");
    cleanup();
    render(mixedViewer("video", 45));
    expect(screen.getByTestId("media").style.width).toBe("640px");
  },
);

test.each(["video", "audio"] as const)(
  "uses retained image expansion for the next preview from %s",
  (kind) => {
    queryMetadata.mockReturnValue({ data: previewMetadata, isError: false });
    const { container, rerender } = render(mixedViewer("image", 42));
    fireEvent.click(screen.getByAltText("File 42"));
    rerender(viewer(kind, 44, vi.fn().mockResolvedValue(undefined)));
    fireEvent.canPlay(screen.getByTestId("media"));
    mouseDrag(screen.getByTestId("player"));
    const preview = container.querySelector("[data-swipe-preview]");
    expect(preview?.classList.contains("min-h-(--viewer-height)")).toBe(true);
    expect(
      preview?.querySelector("img")?.classList.contains("max-h-full"),
    ).toBe(false);
  },
);

test.each([
  { kind: "video", ready: true },
  { kind: "audio", ready: true },
  { kind: "video", ready: false },
  { kind: "audio", ready: false },
] as const)(
  "reserves the expanded image height through a $kind swipe and loading handoff, ready=$ready",
  async ({ kind, ready }) => {
    act(() => viewerSettings.setStartExpanded(true));
    queryMetadata.mockImplementation((id) => ({
      data:
        id === 43
          ? previewMetadata
          : { ...previewMetadata, file_id: id, mime: `${kind}/mp4` },
      isError: false,
    }));
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container, rerender } = render(viewer(kind, 42, navigate, !ready));
    const player = screen.getByTestId("player");
    const viewport = player.closest<HTMLElement>("[data-media-swipe]");
    const card = player.closest<HTMLElement>("[data-swipe-card]");
    if (ready) fireEvent.canPlay(screen.getByTestId("media"));
    mouseDrag(player);
    expect(viewport?.style.minHeight).toBe("max(var(--viewer-height), 600px)");
    expect(card?.style.height).toBe("var(--viewer-height)");
    expect(card?.style.minHeight).toBe("");
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    expect(viewport?.style.minHeight).toBe("max(var(--viewer-height), 600px)");
    expect(
      container.querySelector<HTMLElement>("[data-swipe-exit]")?.style.height,
    ).toBe("var(--viewer-height)");
    await act(() => vi.advanceTimersByTimeAsync(20));
    rerender(
      <MediaSwipeBoundary
        fileId={43}
        fileUrl="/43"
        navigation={{ previous: { fileId: 42 }, next: null, navigate }}
      >
        <ImageViewer
          fileId={43}
          fileUrl="/43"
          width={800}
          height={1200}
          onLoad={vi.fn()}
          onError={vi.fn()}
        />
      </MediaSwipeBoundary>,
    );
    const imageViewport =
      container.querySelector<HTMLElement>("[data-image-swipe]");
    expect(imageViewport?.style.minHeight).toBe(
      "max(var(--viewer-height), 600px)",
    );
    fireEvent.load(screen.getByAltText("File 43"));
    expect(imageViewport?.style.minHeight).toBe("");
  },
);

test.each(["video", "audio"] as const)(
  "releases the reserved expanded-image height after cancelling a %s swipe",
  async (kind) => {
    act(() => viewerSettings.setStartExpanded(true));
    queryMetadata.mockReturnValue({ data: previewMetadata, isError: false });
    const { container } = render(
      viewer(kind, 42, vi.fn().mockResolvedValue(undefined)),
    );
    fireEvent.canPlay(screen.getByTestId("media"));
    mouseDrag(screen.getByTestId("player"));
    const viewport = container.querySelector<HTMLElement>("[data-media-swipe]");
    expect(viewport?.style.minHeight).toBe("max(var(--viewer-height), 600px)");
    fireEvent.mouseUp(window, { clientX: 240, clientY: 100, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(viewport?.style.minHeight).toBe("");
  },
);

test.each([
  {
    mime: "video/mp4",
    origin: "50% calc(var(--viewer-height) / 2)",
  },
  {
    mime: "image/png",
    origin: "50% calc(max(var(--viewer-height), 600px) / 2)",
  },
])(
  "keeps the incoming $mime growth pivot when leaving a differently sized expanded image",
  ({ mime, origin }) => {
    act(() => viewerSettings.setStartExpanded(true));
    const target = { ...previewMetadata, mime };
    queryMetadata.mockReturnValue({ data: target, isError: false });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/42"
        width={800}
        height={2000}
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={{
          previous: null,
          next: { fileId: 43, metadata: target },
          navigate: vi.fn().mockResolvedValue(undefined),
        }}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    mouseDrag(screen.getByAltText("File 42"), true);
    const activeCard =
      container.querySelector<HTMLElement>("[data-swipe-card]");
    if (!activeCard) throw new Error("Incoming swipe card did not mount");
    expect(activeCard.style.transformOrigin).toBe(origin);
    expect(
      activeCard.querySelector("[data-swipe-active-preview]"),
    ).not.toBeNull();
    expect(
      container.querySelector<HTMLElement>("[data-swipe-exit]")?.style
        .transformOrigin,
    ).toBe("");
    mouseDrag(activeCard);
    expect(activeCard.style.transformOrigin).toBe("");
  },
);

test.each(mediaTransitions)(
  "keeps theater mode when navigating from %s to %s and back",
  (initialKind, otherKind) => {
    const { container, rerender } = render(mixedViewer(initialKind, 42));
    if (initialKind === "audio") fireEvent.canPlay(screen.getByTestId("media"));
    if (initialKind === "image") {
      fireEvent.keyDown(window, { key: "t" });
    } else {
      fireEvent.canPlay(screen.getByTestId("media"));
      fireEvent.click(
        screen.getByRole("button", { name: "Enter theater mode" }),
      );
    }
    for (const [kind, id] of [
      [otherKind, 43],
      [initialKind, 42],
    ] as const) {
      rerender(mixedViewer(kind, id));
      const immersive =
        kind === "image"
          ? container.querySelector('[data-viewer-overlay="true"]')
          : screen.getByTestId("player").closest(".fixed");
      expect(immersive).not.toBeNull();
      expect(container.querySelector("[data-media-immersive]")).not.toBeNull();
    }
    if (initialKind === "image") {
      fireEvent.keyDown(window, { key: "Escape" });
    } else {
      fireEvent.canPlay(screen.getByTestId("media"));
      fireEvent.click(
        screen.getByRole("button", { name: "Exit theater mode" }),
      );
    }
    rerender(mixedViewer(otherKind, 43));
    expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
    expect(container.querySelector("[data-video-theater]")).toBeNull();
    expect(container.querySelector("[data-media-immersive]")).toBeNull();
    if (otherKind !== "image") {
      expect(screen.getByTestId("player").closest(".fixed")).toBeNull();
    }
  },
);

test.each(mediaTransitions)(
  "keeps the native fullscreen host and viewport layout from %s to %s and back",
  async (initialKind, otherKind) => {
    let fullscreen: Element | null = null;
    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => fullscreen,
    });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: vi.fn(function (this: HTMLElement) {
        fullscreen = this;
        document.dispatchEvent(new Event("fullscreenchange"));
        return Promise.resolve();
      }),
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: vi.fn(() => {
        fullscreen = null;
        document.dispatchEvent(new Event("fullscreenchange"));
        return Promise.resolve();
      }),
    });
    const { container, rerender } = render(mixedViewer(initialKind, 42));
    if (initialKind === "image") {
      fireEvent.keyDown(window, { key: "f" });
    } else {
      fireEvent.canPlay(screen.getByTestId("media"));
      fireEvent.click(
        screen.getByRole("menuitem", {
          name: "Enter fullscreen",
        }),
      );
    }
    await act(() => Promise.resolve());
    const host = document.fullscreenElement;
    expect(host).not.toBeNull();
    for (const [kind, id] of [
      [otherKind, 43],
      [initialKind, 42],
    ] as const) {
      rerender(mixedViewer(kind, id));
      expect(document.fullscreenElement).toBe(host);
      expect(host?.isConnected).toBe(true);
      expect(container.querySelector("[data-media-immersive]")).not.toBeNull();
      const media =
        kind === "image"
          ? container.querySelector('[data-viewer-overlay="true"]')
          : screen.getByTestId("player");
      expect(host?.contains(media)).toBe(true);
      if (kind !== "image") {
        expect(media?.closest(".fixed")).not.toBeNull();
      }
    }
    await act(() => document.exitFullscreen());
    expect(document.fullscreenElement).toBeNull();
    rerender(mixedViewer(otherKind, 43));
    expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
    expect(container.querySelector("[data-video-theater]")).toBeNull();
    expect(container.querySelector("[data-media-immersive]")).toBeNull();
    if (otherKind !== "image") {
      expect(screen.getByTestId("player").closest(".fixed")).toBeNull();
    }
  },
);

test("does not downgrade a decoded neighbor to its thumbnail when it becomes the active card", async () => {
  act(() => viewerSettings.setFillCanvasBackground(false));
  const finishDecodes: Array<() => void> = [];
  const decodes: Array<Promise<void>> = [];
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () => {
      const decode = new Promise<void>((resolve) =>
        finishDecodes.push(resolve),
      );
      decodes.push(decode);
      return decode;
    },
  });
  try {
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/42"
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={{
          previous: null,
          next: { fileId: 43, metadata: previewMetadata },
          navigate: vi.fn().mockResolvedValue(undefined),
        }}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    const viewport = container.querySelector<HTMLElement>("[data-image-swipe]");
    if (!viewport) throw new Error("Image viewport did not mount");
    mouseDrag(viewport);
    const neighbor = viewport.querySelector<HTMLImageElement>(
      "[data-swipe-preview] img",
    );
    if (!neighbor) throw new Error("Neighbor image did not mount");
    fireEvent.load(neighbor);
    await act(() => {
      finishDecodes[0]();
      return decodes[0];
    });
    expect(neighbor.classList.contains("invisible")).toBe(false);
    expect(viewport.querySelector("[data-swipe-blurhash]")).toBeNull();
    vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(
      true,
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      800,
    );
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    const active = viewport.querySelector<HTMLImageElement>(
      "[data-swipe-active-preview] img",
    );
    if (!active) throw new Error("Active preview did not mount");
    expect(active).not.toBe(neighbor);
    expect(active.getAttribute("src")).toBe(neighbor.getAttribute("src"));
    expect(active.classList.contains("invisible")).toBe(false);
    expect(active.classList.contains("z-10")).toBe(true);
    expect(
      viewport
        .querySelector("[data-swipe-placeholder]")
        ?.classList.contains("z-0"),
    ).toBe(true);
    expect(active.style.backgroundColor).toBe("");
    await act(() => {
      finishDecodes[1]();
      return decodes[1];
    });
    expect(viewport.querySelector("[data-swipe-placeholder]")).toBeNull();
    expect(active.style.backgroundColor).toBe(
      getAverageColorFromBlurhash(previewMetadata.blurhash ?? undefined),
    );
  } finally {
    await act(async () => {
      for (const finish of finishDecodes) finish();
      await Promise.all(decodes);
    });
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test.each(["inline", "theater"])(
  "keeps the %s viewport color through release, loading, and rapid growth transitions",
  async (mode) => {
    act(() => viewerSettings.setFillCanvasBackground(true));
    const metadata = previewMetadata;
    const props = {
      fileId: 42,
      fileUrl: "/42",
      onLoad: vi.fn(),
      onError: vi.fn(),
      navigation: {
        previous: null,
        next: { fileId: 43, metadata },
        getAdjacent: (fileId: number, direction: "previous" | "next") => {
          const adjacentId = fileId + (direction === "next" ? 1 : -1);
          return {
            fileId: adjacentId,
            metadata: {
              ...metadata,
              file_id: adjacentId,
              blurhash:
                adjacentId === 44
                  ? "LKO2?U%2Tw=w]~RBVZRi};RPxuwH"
                  : metadata.blurhash,
            },
          };
        },
        navigate: vi.fn().mockResolvedValue(undefined),
      },
    };
    const { container, rerender } = render(<ImageViewer {...props} />);
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const viewport = container.querySelector<HTMLElement>(
      mode === "inline"
        ? "[data-image-swipe]"
        : "[data-viewer-overlay] [data-image-swipe]",
    );
    if (!viewport) throw new Error("Image viewport did not mount");
    mouseDrag(viewport);
    const color = viewport.style.backgroundColor;
    expect(color).toBe(
      getAverageColorFromBlurhash(metadata.blurhash ?? undefined),
    );
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    expect(viewport.style.backgroundColor).toBe(color);
    expect(viewport.querySelector("[data-swipe-preview]")).toBeNull();
    expect(viewport.querySelector("[data-swipe-backdrop]")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(20));
    rerender(<ImageViewer {...props} fileId={43} fileUrl="/43" />);
    fireEvent.load(screen.getAllByAltText("File 43")[0]);
    expect(viewport.querySelector("[data-swipe-active-preview]")).toBeNull();
    expect(viewport.style.backgroundColor).toBe(color);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(viewport.style.backgroundColor).toBe(color);
    mouseDrag(viewport, true);
    const nextColor = viewport.style.backgroundColor;
    expect(nextColor).not.toBe(color);
    expect(viewport.querySelector("[data-swipe-backdrop]")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(viewport.querySelector('[data-swipe-exit="42"]')).toBeNull();
    expect(viewport.style.backgroundColor).toBe(nextColor);
    await act(() => vi.advanceTimersByTimeAsync(120));
    expect(viewport.style.backgroundColor).toBe(nextColor);
    expect(viewport.querySelector("[data-swipe-exit]")).toBeNull();
  },
);

test.each([
  { mime: "image/png", background: "average", fill: true, tinted: true },
  { mime: "image/png", background: "average", fill: false, tinted: false },
  {
    mime: "application/x-krita",
    background: "average",
    fill: true,
    tinted: true,
  },
  {
    mime: "application/x-krita",
    background: "average",
    fill: false,
    tinted: false,
  },
  { mime: "image/png", background: "checkerboard", fill: false, tinted: false },
  { mime: "image/png", background: "solid", fill: false, tinted: false },
  { mime: "video/mp4", background: "average", fill: false, tinted: false },
  { mime: "audio/mpeg", background: "average", fill: false, tinted: true },
] as const)(
  "respects $mime $background viewport fill=$fill rather than painting a preview backdrop",
  ({ mime, background, fill, tinted }) => {
    act(() => {
      viewerSettings.setImageBackground(background);
      viewerSettings.setFillCanvasBackground(fill);
    });
    queryMetadata.mockReturnValue({
      data: { ...previewMetadata, file_id: 42, mime },
      isError: false,
    });
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(
      mime.startsWith("image/") || isImageProjectFile(mime) ? (
        <ImageViewer
          fileId={42}
          fileUrl="/42"
          onLoad={vi.fn()}
          onError={vi.fn()}
        />
      ) : (
        viewer(mime.startsWith("video/") ? "video" : "audio", 42, navigate)
      ),
    );
    const viewport =
      container.querySelector<HTMLElement>("[data-swipe-card]")?.parentElement;
    expect(viewport).toBeDefined();
    expect(viewport?.style.backgroundColor).toBe(
      tinted
        ? getAverageColorFromBlurhash(previewMetadata.blurhash ?? undefined)
        : "",
    );
    expect(viewport?.style.transform).toBe("");
    expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
  },
);

test("updates viewport color on metadata arrival, reversal, cancellation, settings, and direct navigation", async () => {
  act(() => viewerSettings.setFillCanvasBackground(true));
  const current = { ...previewMetadata, file_id: 42 };
  const next = { ...previewMetadata, blurhash: "LKO2?U%2Tw=w]~RBVZRi};RPxuwH" };
  let nextReady = false;
  queryMetadata.mockImplementation((id) => ({
    data: id === 42 ? current : id === 43 && nextReady ? next : undefined,
    isError: false,
  }));
  const props = {
    fileId: 42,
    fileUrl: "/42",
    onLoad: vi.fn(),
    onError: vi.fn(),
    navigation: {
      previous: { fileId: 41, metadata: { ...current, file_id: 41 } },
      next: { fileId: 43 },
      navigate: vi.fn().mockResolvedValue(undefined),
    },
  };
  const { container, rerender } = render(<ImageViewer {...props} />);
  fireEvent.load(screen.getByAltText("File 42"));
  const viewport = container.querySelector<HTMLElement>("[data-image-swipe]");
  if (!viewport) throw new Error("Image viewport did not mount");
  const currentColor = viewport.style.backgroundColor;
  expect(currentColor).toBe(
    getAverageColorFromBlurhash(current.blurhash ?? undefined),
  );
  mouseDrag(viewport);
  expect(viewport.style.backgroundColor).toBe("");
  nextReady = true;
  rerender(<ImageViewer {...props} />);
  const nextColor = viewport.style.backgroundColor;
  expect(nextColor).toBe(getAverageColorFromBlurhash(next.blurhash));
  expect(nextColor).not.toBe(currentColor);
  fireEvent.mouseMove(window, { clientX: 380, clientY: 125, buttons: 1 });
  expect(viewport.style.backgroundColor).toBe(currentColor);
  fireEvent.mouseMove(window, { clientX: 120, clientY: 125, buttons: 1 });
  expect(viewport.style.backgroundColor).toBe(nextColor);
  fireEvent.blur(window);
  await act(() => vi.advanceTimersByTimeAsync(300));
  expect(viewport.style.backgroundColor).toBe(currentColor);
  act(() => viewerSettings.setImageBackground("checkerboard"));
  expect(viewport.style.backgroundColor).toBe("");
  act(() => viewerSettings.setImageBackground("average"));
  expect(viewport.style.backgroundColor).toBe(currentColor);
  rerender(<ImageViewer {...props} fileId={44} fileUrl="/44" />);
  expect(viewport.style.backgroundColor).toBe("");
});

test.each([
  { mode: "inline", endX: 380 },
  { mode: "inline", endX: 120 },
  { mode: "theater", endX: 380 },
  { mode: "theater", endX: 120 },
])(
  "uses the page background at the $mode navigation boundary at x=$endX",
  async ({ mode, endX }) => {
    act(() => viewerSettings.setFillCanvasBackground(true));
    const current = { ...previewMetadata, file_id: 42 };
    queryMetadata.mockReturnValue({ data: current, isError: false });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/42"
        blurhash={current.blurhash ?? undefined}
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={{
          previous: null,
          next: null,
          navigate: vi.fn(),
        }}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const viewport = container.querySelector<HTMLElement>(
      mode === "inline"
        ? "[data-image-swipe]"
        : "[data-viewer-overlay] [data-image-swipe]",
    );
    if (!viewport) throw new Error("Image viewport did not mount");
    const currentColor = viewport.style.backgroundColor;
    expect(currentColor).not.toBe("");
    fireEvent.mouseDown(viewport, {
      clientX: 250,
      clientY: 125,
      button: 0,
      buttons: 1,
    });
    fireEvent.mouseMove(window, {
      clientX: endX,
      clientY: 125,
      buttons: 1,
    });
    expect(viewport.style.backgroundColor).toBe("");
    expect(viewport.classList.contains("bg-background")).toBe(true);
    expect(viewport.querySelector("[data-swipe-preview]")).toBeNull();
    fireEvent.blur(window);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(viewport.style.backgroundColor).toBe(currentColor);
  },
);

test.each(["inline", "theater"])(
  "keeps the %s backing viewport neutral with image-only backgrounds during a swipe",
  async (mode) => {
    act(() => viewerSettings.setFillCanvasBackground(false));
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(400);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(300);
    const current = { ...previewMetadata, file_id: 42 };
    const next = {
      ...previewMetadata,
      file_id: 43,
      blurhash: "LKO2?U%2Tw=w]~RBVZRi};RPxuwH",
    };
    queryMetadata.mockImplementation((id) => ({
      data: id === 42 ? current : next,
      isError: false,
    }));
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/42"
        blurhash={current.blurhash ?? undefined}
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={{
          previous: null,
          next: { fileId: 43, metadata: next },
          navigate: vi.fn().mockResolvedValue(undefined),
        }}
      />,
    );
    const image = screen.getByAltText("File 42");
    Object.defineProperties(image, {
      naturalWidth: { value: current.width },
      naturalHeight: { value: current.height },
    });
    fireEvent.load(image);
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const viewport = container.querySelector<HTMLElement>(
      mode === "inline"
        ? "[data-image-swipe]"
        : "[data-viewer-overlay] [data-image-swipe]",
    );
    if (!viewport) throw new Error("Image viewport did not mount");
    expect(viewport.style.backgroundColor).toBe("");
    expect(
      viewport.querySelector<HTMLImageElement>('img[alt="File 42"]')?.style
        .backgroundColor,
    ).toBe(getAverageColorFromBlurhash(current.blurhash ?? undefined));
    mouseDrag(viewport);
    expect(viewport.style.backgroundColor).toBe("");
    expect(
      viewport.querySelector<HTMLElement>(
        "[data-swipe-preview] [data-swipe-card-background]",
      )?.style.backgroundColor,
    ).toBe("");
    expect(
      viewport.querySelector<HTMLElement>("[data-swipe-placeholder]")?.style
        .backgroundColor,
    ).toBe(getAverageColorFromBlurhash(next.blurhash));
    act(() => viewerSettings.setFillCanvasBackground(true));
    expect(viewport.style.backgroundColor).toBe(
      getAverageColorFromBlurhash(next.blurhash),
    );
    act(() => viewerSettings.setFillCanvasBackground(false));
    expect(viewport.style.backgroundColor).toBe("");
    fireEvent.blur(window);
    await act(() => vi.advanceTimersByTimeAsync(300));
    expect(viewport.style.backgroundColor).toBe("");
  },
);

test.each([
  { mode: "inline", input: "mouse" },
  { mode: "inline", input: "touch" },
  { mode: "theater", input: "mouse" },
  { mode: "theater", input: "touch" },
])(
  "keeps $mode backgrounds opaque and controls stationary while $input swipes ramp the tint",
  async ({ mode, input }) => {
    const review = renderHook(useReviewSettingsActions).result.current;
    act(() => {
      review.setThreshold("left", 10);
      review.setThreshold("right", 35);
    });
    try {
      const navigate = vi.fn().mockResolvedValue(undefined);
      const { container } = render(
        <ImageViewer
          fileId={42}
          fileUrl="/42"
          onLoad={vi.fn()}
          onError={vi.fn()}
          navigation={{
            previous: { fileId: 41 },
            next: { fileId: 43 },
            getAdjacent: (id, direction) => ({
              fileId: id + (direction === "next" ? 1 : -1),
            }),
            navigate,
          }}
        />,
      );
      fireEvent.load(screen.getByAltText("File 42"));
      if (mode === "theater") {
        fireEvent.keyDown(window, { key: "t" });
        await act(() => vi.advanceTimersByTimeAsync(100));
      }
      const viewport = container.querySelector<HTMLElement>(
        mode === "inline"
          ? "[data-image-swipe]"
          : "[data-viewer-overlay] [data-image-swipe]",
      );
      if (!viewport) throw new Error("Image swipe viewport did not mount");
      const controls = viewport.querySelector<HTMLElement>(
        "[data-viewer-controls]",
      );
      if (!controls) throw new Error("Image viewer controls did not mount");
      expect(controls.parentElement).toBe(viewport);
      expect(
        controls.closest("[data-swipe-card], [data-swipe-exit]"),
      ).toBeNull();
      const background = () =>
        viewport.querySelector<HTMLElement>(
          "[data-swipe-active-preview] [data-swipe-card-background]",
        ) ??
        viewport.querySelector<HTMLElement>(
          "[data-swipe-card] [data-swipe-card-background]",
        );
      const tint = () =>
        viewport.querySelector<HTMLElement>(
          "[data-swipe-card] [data-swipe-tint]",
        );
      const point = (x: number) => ({
        clientX: x,
        clientY: 100,
        identifier: 1,
      });
      const down = () =>
        input === "touch"
          ? fireEvent.touchStart(viewport, { touches: [point(250)] })
          : fireEvent.mouseDown(viewport, {
              ...point(250),
              button: 0,
              buttons: 1,
            });
      const move = async (x: number) => {
        if (input === "touch")
          fireEvent.touchMove(viewport, { touches: [point(x)] });
        else fireEvent.mouseMove(window, { ...point(x), buttons: 1 });
        await act(() => vi.advanceTimersByTimeAsync(20));
      };
      const dragX = (direction: "left" | "right", progress: number) =>
        250 +
        ((direction === "left" ? -32 : 112) * progress) /
          SWIPE_CARD_DRAG_ELASTIC;
      const midpoint = (1 + MEDIA_SWIPE_INTENT_START) / 2;
      const releaseX = dragX("left", 1.1);
      expect(background()?.style.opacity).toBe("");
      down();
      await move(dragX("left", MEDIA_SWIPE_INTENT_START * 0.75));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(0);
      await move(dragX("left", midpoint));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBeCloseTo(0.5);
      await move(releaseX);
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(1);
      expect(viewport.querySelector("[data-viewer-controls]")).toBe(controls);
      expect(
        viewport.querySelector<HTMLElement>(
          "[data-swipe-preview] [data-swipe-card-background]",
        )?.style.opacity,
      ).toBe("");
      await move(dragX("left", MEDIA_SWIPE_INTENT_START / 2));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(0);
      await move(dragX("right", MEDIA_SWIPE_INTENT_START / 2));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(0);
      await move(dragX("right", midpoint));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBeCloseTo(0.5);
      await move(dragX("right", 1.1));
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(1);
      await move(releaseX);
      const outgoingBackground = background();
      if (input === "touch")
        fireEvent.touchEnd(viewport, {
          touches: [],
          changedTouches: [point(releaseX)],
        });
      else fireEvent.mouseUp(window, { ...point(releaseX), button: 0 });
      await act(() => vi.advanceTimersByTimeAsync(20));
      expect(outgoingBackground?.style.opacity).toBe("");
      expect(background()?.style.opacity).toBe("");
      expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
      expect(viewport.querySelectorAll("[data-viewer-controls]")).toHaveLength(
        1,
      );
      expect(viewport.querySelector("[data-viewer-controls]")).toBe(controls);
      const exitingCard =
        viewport.querySelector<HTMLElement>("[data-swipe-exit]");
      expect(exitingCard).not.toBeNull();
      expect(exitingCard?.contains(controls)).toBe(false);
      expect(
        Number(controls.className.match(/\bz-(\d+)\b/)?.[1]),
      ).toBeGreaterThan(Number(exitingCard?.style.zIndex));
      if (mode === "theater") {
        expect(
          controls.querySelector<HTMLButtonElement>(
            '[title="Fit to screen (0)"]',
          )?.disabled,
        ).toBe(true);
        expect(
          controls.querySelector<HTMLButtonElement>(
            '[title="Exit viewer (Esc)"]',
          )?.disabled,
        ).toBe(false);
      }
      down();
      await move(releaseX);
      expect(background()?.style.opacity).toBe("");
      expect(Number(tint()?.style.opacity)).toBe(1);
      fireEvent.blur(window);
      await act(() => vi.advanceTimersByTimeAsync(300));
      expect(background()?.style.opacity).toBe("");
      expect(tint()).toBeNull();
      expect(navigate).toHaveBeenCalledTimes(1);
      expect(viewport.querySelector("[data-viewer-controls]")).toBe(controls);
    } finally {
      act(() => review.resetControlsSettings());
    }
  },
);

test.each(["video", "audio"] as const)(
  "moves the entire %s card, including controls and ratings, and only navigates on release",
  async (kind) => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(viewer(kind, 42, navigate));
    fireEvent.canPlay(screen.getByTestId("media"));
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
    expect(preview?.style.transform).toMatch(/^scale\(0\.9/);
    expect(preview?.querySelector("img")).toBeNull();
    expect(preview?.parentElement?.hasAttribute("data-media-swipe")).toBe(true);
    expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
    expect(screen.queryByText("Next", { exact: true })).toBeNull();
    expect(card?.querySelector(".bg-primary\\/15")).toBeNull();
    expect(
      card?.querySelector<HTMLElement>("[data-swipe-tint]")?.style
        .backgroundColor,
    ).toBe(
      `color-mix(in oklab, var(--primary) ${MEDIA_SWIPE_TINT_MAX_OPACITY * 100}%, transparent)`,
    );
    expect(navigate).not.toHaveBeenCalled();
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  },
);

test("lowers outgoing image priority while prioritizing the incoming swipe preview", () => {
  queryMetadata.mockImplementation((fileId) => ({
    data: fileId === 43 ? previewMetadata : undefined,
    isError: false,
  }));
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/image.png"
      width={640}
      height={360}
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={{
        previous: { fileId: 41 },
        next: { fileId: 43 },
        navigate: vi.fn().mockResolvedValue(undefined),
      }}
    />,
  );
  const image = screen.getByAltText<HTMLImageElement>("File 42");
  expect(image.getAttribute("fetchpriority")).toBe("high");
  fireEvent.load(image);
  mouseDrag(image, true);

  expect(container.querySelector("[data-swipe-exit] img")).toBe(image);
  expect(image.fetchPriority).toBe("low");
  expect(
    container
      .querySelector('[data-swipe-active-preview="43"] img')
      ?.getAttribute("fetchpriority"),
  ).toBe("high");
});

test.each(["video", "audio"] as const)(
  "retains the actual outgoing %s card as a passive layer while the incoming card is draggable",
  async (kind) => {
    const nativeAnimations = vi.spyOn(HTMLElement.prototype, "animate");
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(viewer(kind, 42, navigate));
    fireEvent.canPlay(screen.getByTestId("media"));
    const oldCard = container.querySelector<HTMLElement>("[data-swipe-card]");
    const oldPlayer = screen.getByTestId("player");
    const distance =
      400 + 300 * Math.sin((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180);
    const rotation = (-117 / distance) * MEDIA_SWIPE_MAX_ROTATION;
    const arcY =
      300 *
      MEDIA_SWIPE_PIVOT_HEIGHT *
      (1 - Math.cos((rotation * Math.PI) / 180));
    const targetY =
      300 *
      MEDIA_SWIPE_PIVOT_HEIGHT *
      (1 - Math.cos((MEDIA_SWIPE_MAX_ROTATION * Math.PI) / 180));
    mouseDrag(screen.getByTestId("media"), true);
    expect(oldCard?.isConnected).toBe(true);
    expect(oldCard?.getAttribute("data-swipe-exit")).toBe("42");
    expect(oldCard?.contains(oldPlayer)).toBe(true);
    expect(oldCard?.hasAttribute("inert")).toBe(true);
    expect(oldCard?.style.pointerEvents).toBe("none");
    const activeCard =
      container.querySelector<HTMLElement>("[data-swipe-card]");
    if (!activeCard) throw new Error("Incoming card did not mount");
    expect(activeCard).not.toBe(oldCard);
    expect(activeCard.style.transform).not.toContain("scale");
    expect(activeCard.style.boxShadow).toBe("none");
    const entryIndex = nativeAnimations.mock.contexts.indexOf(activeCard);
    const exitIndex = nativeAnimations.mock.contexts.indexOf(oldCard);
    expect(nativeAnimations.mock.calls[entryIndex]?.[0]).toEqual([
      {
        scale: expect.stringMatching(/^0\.9/),
        easing: `cubic-bezier(${SWIPE_CARD_GROWTH_EASING.join(",")})`,
      },
      { scale: "1" },
    ]);
    expect(nativeAnimations.mock.calls[entryIndex]?.[1]).toMatchObject({
      duration: 200,
      easing: "cubic-bezier(0, 0, 0.58, 1)",
    });
    expect(nativeAnimations.mock.calls[entryIndex]?.[1]).not.toMatchObject({
      composite: "add",
    });
    expect(nativeAnimations.mock.calls[exitIndex]?.[0]).toEqual([
      { translate: `-117px ${arcY}px`, transform: `rotate(${rotation}deg)` },
      {
        translate: `${-distance}px ${targetY}px`,
        transform: `rotate(${-MEDIA_SWIPE_MAX_ROTATION}deg)`,
      },
    ]);
    expect(nativeAnimations.mock.calls[exitIndex]?.[1]).not.toMatchObject({
      composite: "add",
    });
    const entryAnimation = nativeAnimations.mock.results[entryIndex];
    const exitAnimation = nativeAnimations.mock.results[exitIndex];
    if (entryAnimation.type !== "return" || exitAnimation.type !== "return")
      throw new Error("Entry and exit animations did not start");
    expect(entryAnimation.value.startTime).toBe(exitAnimation.value.startTime);
    mouseDrag(activeCard);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(activeCard.style.translate).toBe(`-117px ${arcY}px`);
    expect(
      nativeAnimations.mock.contexts.filter((node) => node === activeCard),
    ).toHaveLength(1);
    expect(container.querySelector('[data-swipe-preview="44"]')).not.toBeNull();
    expect(oldCard?.isConnected).toBe(true);
    await act(() => vi.advanceTimersByTimeAsync(220));
    expect(oldCard?.isConnected).toBe(false);
    expect(activeCard.style.boxShadow).toBe("");
    expect(container.querySelector("[data-swipe-card]")).toBe(activeCard);
    fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(navigate.mock.calls.map(([id]) => id)).toEqual([43, 44]);
  },
);

test.each(["video", "audio"] as const)(
  "does not turn %s seek gestures into navigation",
  async (kind) => {
    const navigate = vi.fn().mockResolvedValue(undefined);
    const { container } = render(viewer(kind, 42, navigate));
    fireEvent.canPlay(screen.getByTestId("media"));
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
  fireEvent.canPlay(screen.getByTestId("media"));
  mouseDrag(screen.getByTestId("media"), true);
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  rerender(viewer("audio", 43, navigate));
  expect(
    container.querySelector('[data-swipe-active-preview="43"]'),
  ).not.toBeNull();
  fireEvent.canPlay(screen.getByTestId("media"));
  expect(container.querySelector("[data-swipe-preview]")).toBeNull();
  expect(container.querySelector("[data-swipe-active-preview]")).toBeNull();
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
  fireEvent.click(screen.getByRole("menuitem", { name: "Fit to viewer" }));
  expect(media.style.width).toBe("100%");
  expect(media.style.height).toBe("100%");
  fireEvent.click(screen.getByRole("menuitem", { name: "Use natural size" }));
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
  fireEvent.canPlay(screen.getByTestId("media"));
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
  fireEvent.canPlay(screen.getByTestId("media"));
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
    container.querySelector<HTMLElement>(
      "[data-swipe-card] [data-swipe-card-background]",
    )?.style.backgroundColor,
  ).not.toBe("");
  rerender(renderMedia("audio"));
  expect(
    container.querySelector<HTMLElement>("[data-audio-artwork-layout]")?.style
      .backgroundColor,
  ).not.toBe("");
  rerender(renderMedia("image"));
  fireEvent.load(screen.getByAltText("File 42"));
  expect(
    container.querySelector<HTMLElement>(
      "[data-swipe-card] [data-swipe-card-background]",
    )?.style.backgroundColor,
  ).not.toBe("");
  expect(
    container.querySelector("[data-swipe-card] [data-swipe-card-background]")
      ?.className,
  ).not.toContain("checkerboard");
  const { result } = renderHook(useImageBackground);
  expect(result.current).toBe("checkerboard");
  act(() => viewerSettings.setImageBackground("solid"));
  expect(
    container.querySelector<HTMLElement>(
      "[data-swipe-card] [data-swipe-card-background]",
    )?.style.backgroundColor,
  ).toBe("");
});

test("drags a deleted file card to navigate to next and previous files", async () => {
  const deletedFile: FileMetadata = {
    ...previewMetadata,
    file_id: 42,
    mime: "image/png",
    is_deleted: true,
    is_trashed: false,
  };
  const nextFile: FileMetadata = {
    ...previewMetadata,
    file_id: 43,
    mime: "image/png",
  };
  const previousFile: FileMetadata = {
    ...previewMetadata,
    file_id: 41,
    mime: "image/png",
  };
  const navigate = vi.fn();
  const navigation = {
    previous: { fileId: 41, metadata: previousFile },
    next: { fileId: 43, metadata: nextFile },
    navigate,
  };
  const { container } = render(
    <MediaSwipeBoundary fileId={42} fileUrl="/42" navigation={navigation}>
      <DeletedFileViewer data={deletedFile} />
    </MediaSwipeBoundary>,
  );
  const viewport = container.querySelector<HTMLElement>("[data-media-swipe]");
  if (!viewport) throw new Error("Deleted file swipe viewport did not mount");
  expect(viewport.querySelector("[data-deleted-file-card]")).not.toBeNull();
  expect(viewport.className).toContain("cursor-grab");

  mouseDrag(viewport, false);
  expect(
    viewport.querySelector('[data-swipe-preview="43"] img'),
  ).not.toBeNull();
  fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
});

test("swiping onto a deleted file previews the deleted card and hands off cleanly", async () => {
  const deletedNext: FileMetadata = {
    ...previewMetadata,
    file_id: 43,
    mime: "image/png",
    is_deleted: true,
    is_trashed: false,
  };
  const navigate = vi.fn();
  const navigation = {
    previous: null,
    next: { fileId: 43, metadata: deletedNext },
    navigate,
  };
  const { container, rerender } = render(
    <MediaSwipeBoundary fileId={42} fileUrl="/42" navigation={navigation}>
      <ImageViewer
        fileId={42}
        fileUrl="/42"
        width={640}
        height={360}
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={navigation}
      />
    </MediaSwipeBoundary>,
  );
  fireEvent.load(screen.getByAltText("File 42"));
  const viewport = container.querySelector<HTMLElement>("[data-image-swipe]");
  if (!viewport) throw new Error("Image swipe viewport did not mount");

  mouseDrag(viewport, false);
  expect(
    viewport.querySelector(
      '[data-swipe-preview="43"] [data-deleted-file-card]',
    ),
  ).not.toBeNull();
  expect(viewport.querySelector('[data-swipe-preview="43"] img')).toBeNull();

  fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);

  rerender(
    <MediaSwipeBoundary
      fileId={43}
      fileUrl="/43"
      navigation={{
        previous: { fileId: 42, metadata: previewMetadata },
        next: null,
        navigate,
      }}
    >
      <DeletedFileViewer data={deletedNext} />
    </MediaSwipeBoundary>,
  );
  expect(container.querySelector("[data-swipe-active-preview]")).toBeNull();
  expect(container.querySelector("[data-deleted-file-card]")).not.toBeNull();
});
