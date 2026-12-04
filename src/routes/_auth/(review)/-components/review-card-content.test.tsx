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
import { IconArchive } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { FileViewer } from "@/components/file-detail/file-viewer";
import { useQuickActions } from "@/stores/quick-actions-store";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import { useSidebarSide } from "@/stores/sidebar-store";
import {
  useFileViewerSettingsActions,
  useMediaStartLooped,
} from "@/stores/file-viewer-settings-store";
import { ReviewCardContent } from "./review-card-content";
import type { QuickAction } from "@/lib/quick-actions";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { CSSProperties, ComponentProps, ReactNode, Ref } from "react";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  fullscreen: false,
  smallLayout: false,
  metadata: {
    file_id: 42,
    mime: "video/mp4",
    ext: "mp4",
    filetype_enum: 1,
    filetype_forced: false,
    filetype_human: "Video",
    width: 640,
    height: 480,
    size: 1,
    duration: null,
    has_audio: true,
    hash: "fixture",
    blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
    num_frames: 1,
    num_words: null,
    is_inbox: true,
  } satisfies FileMetadata,
}));

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/hooks/use-watch-history-tracking", () => ({
  useLocalWatchHistoryTracker: () => {},
  useRemoteFileViewTimeTracker: () => {},
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: mocks.metadata, isPending: false }),
}));
vi.mock("@/hooks/use-url-with-api-key", () => {
  const media = () => ({ url: "/media", onLoad: vi.fn(), onError: vi.fn() });
  return {
    useFullFileIdUrl: media,
    useRenderFileIdUrl: media,
    useImagePreviewUrl: media,
    useThumbnailUrl: (id: number) => ({
      ...media(),
      url: `/thumbnail-${id}.png`,
    }),
    useImageDetailCheckpoints: () => undefined,
    RenderFormat: { WEBP: 33 },
  };
});
vi.mock("@/components/file-detail/ratings-overlay", () => ({
  RatingsOverlay: () => null,
}));
vi.mock("@/components/file-detail/viewers/video-poster", () => ({
  VideoPoster: () => null,
}));
vi.mock("@/components/file-detail/viewers/media-swipe-card", () => {
  const Container = ({ children }: { children: ReactNode }) => children;
  return {
    MediaSwipeBoundary: Container,
    MediaSwipeViewport: Container,
    MediaSwipeSurface: Container,
    MediaSwipeUnderCard: () => null,
    useMediaSwipe: () => {
      const [viewerMode, setViewerMode] = useState<
        "inline" | "theater" | "fullscreen"
      >(mocks.fullscreen ? "fullscreen" : "inline");
      const [videoZoomFill, setVideoZoomFill] = useState(false);
      const fullscreenRootRef = useRef<HTMLDivElement>(null);
      return {
        onReady: vi.fn(),
        swipe: { key: "fixture", isActiveCard: () => true, cancel: vi.fn() },
        viewerMode,
        fullscreenRootRef,
        enterFullscreen: () => setViewerMode("fullscreen"),
        exitViewerMode: () => setViewerMode("inline"),
        toggleTheater: () =>
          setViewerMode((mode) => (mode === "theater" ? "inline" : "theater")),
        toggleFullscreen: () =>
          setViewerMode((mode) =>
            mode === "fullscreen" ? "inline" : "fullscreen",
          ),
        videoZoomFill,
        setVideoZoomFill,
      };
    },
  };
});
vi.mock("@/components/file-actions/file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => null,
}));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  FileActionsProvider: ({ children }: { children: ReactNode }) => children,
  useFileItemActions: (
    _item: unknown,
    _hideReview: boolean,
    onShowTags?: () => void,
  ) => ({
    getCommand: (action: QuickAction) => ({
      id: action.type,
      label: action.type === "showTags" ? "Show file tags" : "Archive",
      icon: IconArchive,
      onClick: action.type === "showTags" ? onShowTags : mocks.archive,
    }),
  }),
}));
vi.mock("@videojs/react", () => {
  const container = document.createElement("div");
  container.getBoundingClientRect = () => new DOMRect(0, 0, 1280, 720);
  return {
    selectFullscreen: (state: unknown) => state,
    selectControls: (state: unknown) => state,
    usePlayer: () => ({ isFullscreen: mocks.fullscreen }),
    useContainer: () => container,
  };
});
vi.mock("@videojs/react/video", () => ({
  VideoPlayer: ({ children }: { children: ReactNode }) => children,
  usePlayer: () => mocks.fullscreen,
  Video: ({
    onCanPlay,
    style,
    className,
    loop,
    ref,
  }: {
    onCanPlay?: () => void;
    style?: CSSProperties;
    className?: string;
    loop?: boolean;
    ref?: Ref<HTMLVideoElement>;
  }) => (
    <div data-testid="player" onCanPlayCapture={onCanPlay}>
      <video
        ref={ref}
        data-testid="player-media"
        style={style}
        className={className}
        loop={loop}
      />
    </div>
  ),
}));
vi.mock("@videojs/react/audio", () => ({
  Audio: ({
    onCanPlay,
    loop,
    ref,
  }: {
    onCanPlay?: () => void;
    loop?: boolean;
    ref?: Ref<HTMLAudioElement>;
  }) => (
    <div data-testid="player" onCanPlayCapture={onCanPlay}>
      <audio ref={ref} data-testid="player-media" loop={loop} />
    </div>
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
vi.mock("@/components/videojs/video/shared/screen-controls", () => ({
  FullscreenButton: (props: ComponentProps<"button">) => (
    <button {...props}>Fullscreen</button>
  ),
  FullscreenMenuItem: () => <button role="menuitem">Enter fullscreen</button>,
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
    <div>
      {children}
      <div role="toolbar" aria-label="Player controls">
        {quickActions}
        {viewControls}
        <button>Settings</button>
        <div role="menu">
          {overflowControls}
          {fullscreenButton ?? (
            <button role="menuitem">Enter fullscreen</button>
          )}
        </div>
      </div>
    </div>
  ),
}));
vi.mock("@/components/videojs/audio/skin", () => ({
  AudioSkin: ({ children }: { children: ReactNode }) => <div>{children}</div>,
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
    <div role="toolbar" aria-label="Player controls">
      {quickActions}
      {actions}
      {menu}
    </div>
  ),
}));

let actions: ReturnType<typeof useQuickActions>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  mocks.fullscreen = false;
  mocks.smallLayout = false;
  mocks.metadata.mime = "video/mp4";
  actions = renderHook(useQuickActions).result.current;
  const settings = renderHook(useReviewSettingsActions).result.current;
  const sidebar = renderHook(() => useSidebarSide("right")).result.current;
  const viewerSettings = renderHook(useFileViewerSettingsActions).result
    .current;
  act(() => {
    actions.reset();
    actions.addButton({ type: "archive" });
    settings.setImmersiveMode(false);
    sidebar.setMobileOpen(false);
    viewerSettings.setVideoStartExpanded(false);
    viewerSettings.setMediaStartLooped(true);
    viewerSettings.setImageBackground("solid");
    viewerSettings.setFillCanvasBackground(false);
  });
});

test.each(["video/mp4", "audio/mpeg"])(
  "preloaded Review %s card respects global mediaStartLooped changes before becoming active",
  async (mime) => {
    mocks.metadata.mime = mime;
    const viewerSettings = renderHook(useFileViewerSettingsActions).result
      .current;
    const { rerender } = render(
      <ReviewCardContent fileId={42} isTop={false} />,
    );
    act(() => viewerSettings.setMediaStartLooped(false));
    rerender(<ReviewCardContent fileId={42} isTop />);
    await screen.findByTestId("player");
    const media = screen.getByTestId<HTMLMediaElement>("player-media");
    expect(media.loop).toBe(false);
  },
);

test.each(["video/mp4", "audio/mpeg"])(
  "toggles loop locally from Review %s overflow menu without changing start setting",
  async (mime) => {
    mocks.metadata.mime = mime;
    const startLooped = renderHook(useMediaStartLooped);
    render(<ReviewCardContent fileId={42} isTop />);
    await screen.findByTestId("player");
    if (mime.startsWith("audio/"))
      fireEvent.canPlay(screen.getByTestId("player"));
    const media = screen.getByTestId<HTMLMediaElement>("player-media");
    expect(media.loop).toBe(true);
    fireEvent.click(screen.getByRole("menuitem", { name: "Disable loop" }));
    expect(media.loop).toBe(false);
    expect(startLooped.result.current).toBe(true);
    fireEvent.click(screen.getByRole("menuitem", { name: "Enable loop" }));
    expect(media.loop).toBe(true);
  },
);
test.each([
  { mime: "video/mp4", isTop: true },
  { mime: "video/mp4", isTop: false },
  { mime: "audio/mpeg", isTop: true },
  { mime: "audio/mpeg", isTop: false },
])(
  "shows the shared inbox icon on Review $mime (active=$isTop)",
  async ({ mime, isTop }) => {
    mocks.metadata.mime = mime;
    render(<ReviewCardContent fileId={42} isTop={isTop} />);

    expect(screen.getByRole("img", { name: "In inbox" })).toBeTruthy();
    if (isTop) await screen.findByTestId("player");
  },
);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test.each([
  { surface: "details", mime: "video/mp4" },
  { surface: "details", mime: "audio/mpeg" },
  { surface: "Review", mime: "video/mp4" },
  { surface: "Review", mime: "audio/mpeg" },
])(
  "executes quick actions from $surface $mime player controls",
  async ({ surface, mime }) => {
    mocks.metadata.mime = mime;
    render(
      surface === "Review" ? (
        <ReviewCardContent fileId={42} isTop />
      ) : (
        <FileViewer data={mocks.metadata} />
      ),
    );
    await screen.findByTestId("player");
    if (mime.startsWith("audio/"))
      fireEvent.canPlay(screen.getByTestId("player"));
    const trigger = screen.getByRole("button", { name: "Quick actions" });
    expect(trigger.closest('[role="toolbar"]')).toBeTruthy();
    expect(trigger.classList.contains("size-9")).toBe(true);
    fireEvent.click(trigger);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledOnce();
  },
);

test.each([
  { surface: "details", mime: "video/mp4", mode: "fullscreen" },
  { surface: "details", mime: "video/mp4", mode: "theater" },
  { surface: "Review", mime: "video/mp4", mode: "fullscreen" },
  { surface: "Review", mime: "video/mp4", mode: "theater" },
  { surface: "Review", mime: "audio/mpeg", mode: "theater" },
])(
  "uses the tags drawer in $surface $mime $mode",
  async ({ surface, mime, mode }) => {
    mocks.metadata.mime = mime;
    mocks.fullscreen = mode === "fullscreen";
    const state = renderHook(() => ({
      sidebar: useSidebarSide("right"),
      settings: useReviewSettingsActions(),
    }));
    act(() => {
      actions.reset();
      actions.addButton({ type: "showTags" });
      if (surface === "Review" && mode === "theater")
        state.result.current.settings.setImmersiveMode(true);
    });
    render(
      surface === "Review" ? (
        <ReviewCardContent fileId={42} isTop />
      ) : (
        <FileViewer data={mocks.metadata} />
      ),
    );
    await screen.findByTestId("player");
    if (mime.startsWith("audio/"))
      fireEvent.canPlay(screen.getByTestId("player"));
    if (surface === "details" && mode === "theater")
      fireEvent.click(
        screen.getByRole("button", { name: "Enter theater mode" }),
      );
    fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Show file tags" }),
    );
    expect(state.result.current.sidebar.mobileOpen).toBe(true);
  },
);

test.each(["video/mp4", "audio/mpeg"])(
  "expands and collapses Review from %s controls",
  async (mime) => {
    mocks.metadata.mime = mime;
    const state = renderHook(useReviewImmersiveMode);
    render(<ReviewCardContent fileId={42} isTop />);
    await screen.findByTestId("player");
    if (mime.startsWith("audio/"))
      fireEvent.canPlay(screen.getByTestId("player"));
    fireEvent.click(screen.getByRole("button", { name: "Enter theater mode" }));
    expect(state.result.current).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Exit theater mode" }));
    expect(state.result.current).toBe(false);
  },
);

test.each([false, true])(
  "matches File Details video control order in Review (compact: %s)",
  async (smallLayout) => {
    mocks.smallLayout = smallLayout;
    const labels = () =>
      Array.from(
        screen.getByRole("toolbar").querySelectorAll("button"),
        (button) => button.getAttribute("aria-label") ?? button.textContent,
      );
    const details = render(<FileViewer data={mocks.metadata} />);
    await screen.findByTestId("player");
    const detailsLabels = labels();
    details.unmount();
    render(<ReviewCardContent fileId={42} isTop />);
    await screen.findByTestId("player");
    expect(labels()).toEqual(detailsLabels);
    expect(labels()).toEqual([
      "Quick actions",
      "Enter theater mode",
      "Settings",
      "Disable loop",
      "Fit to viewer",
      "Enter fullscreen",
    ]);
  },
);

test("switches Review video between natural size and filling the container", async () => {
  render(<ReviewCardContent fileId={42} isTop />);
  await screen.findByTestId("player");
  const media = screen.getByTestId("player-media");
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("480px");
  fireEvent.click(screen.getByRole("menuitem", { name: "Fit to viewer" }));
  expect(media.style.width).toBe("100%");
  expect(media.style.height).toBe("100%");
  fireEvent.click(screen.getByRole("menuitem", { name: "Use natural size" }));
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("480px");
});

test("uses File Details audio artwork and controls layout in Review", async () => {
  mocks.metadata.mime = "audio/mpeg";
  const details = render(<FileViewer data={mocks.metadata} />);
  await screen.findByTestId("player");
  const detailsArtwork = screen.getByAltText("Artwork for file 42");
  const detailsSource = detailsArtwork.getAttribute("src");
  const detailsClass = detailsArtwork.className;
  details.unmount();

  const review = render(<ReviewCardContent fileId={42} isTop />);
  await screen.findByTestId("player");
  const artwork = screen.getByAltText("Artwork for file 42");
  expect(artwork.getAttribute("src")).toBe(detailsSource);
  expect(artwork.className).toBe(detailsClass);
  expect(screen.queryByRole("toolbar")).toBeNull();
  fireEvent.canPlay(screen.getByTestId("player"));
  expect(screen.getByAltText("Artwork for file 42")).toBe(artwork);
  expect(
    screen.getByRole("toolbar").closest("[data-audio-controls]"),
  ).toBeTruthy();

  review.rerender(<ReviewCardContent fileId={42} />);
  expect(screen.getByAltText("Artwork for file 42").getAttribute("src")).toBe(
    detailsSource,
  );
  expect(screen.queryByTestId("player")).toBeNull();
  expect(screen.queryByRole("toolbar")).toBeNull();
  const placeholder = review.container.querySelector(
    "[data-audio-controls-placeholder]",
  );
  expect(placeholder).not.toBeNull();
  expect(placeholder?.closest("[inert]")).not.toBeNull();
  expect(review.container.querySelector("audio")).toBeNull();
});

test.each([true, false])(
  "uses Review's selected audio background on active and preview cards (top: %s)",
  async (isTop) => {
    mocks.metadata.mime = "audio/mpeg";
    const settings = renderHook(useFileViewerSettingsActions).result.current;
    act(() => {
      settings.setImageBackground("solid");
      settings.setFillCanvasBackground(true);
    });
    const { container } = render(
      <ReviewCardContent
        fileId={42}
        isTop={isTop}
        background={{
          imageBackground: "average",
          cycleImageBackground: vi.fn(),
        }}
      />,
    );
    if (isTop) await screen.findByTestId("player");
    expect(
      container.querySelector<HTMLElement>("[data-audio-artwork-layout]")?.style
        .backgroundColor,
    ).not.toBe("");
  },
);

test.each([
  { isTop: false, isExiting: false },
  { isTop: true, isExiting: true },
])(
  "omits active controls for inactive/exiting Review cards ($isTop/$isExiting)",
  async (props) => {
    render(<ReviewCardContent fileId={42} {...props} />);
    if (props.isTop) await screen.findByTestId("player");
    expect(screen.queryByRole("button", { name: "Quick actions" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Enter theater mode" }),
    ).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "Disable loop" })).toBeNull();
    expect(
      screen.queryByRole("menuitem", { name: "Fit to viewer" }),
    ).toBeNull();
  },
);

test.each([
  { isTop: false, isExiting: false },
  { isTop: false, isExiting: true },
])(
  "keeps image quick actions visible but inert on preview/exiting cards ($isExiting)",
  (props) => {
    mocks.metadata.mime = "image/png";
    const { container, rerender } = render(
      <ReviewCardContent fileId={42} {...props} />,
    );
    const trigger = screen.getByRole("button", { name: "Quick actions" });
    const controls = trigger.closest("[data-review-controls]");
    expect(controls?.hasAttribute("inert")).toBe(true);

    rerender(<ReviewCardContent fileId={42} isTop />);
    expect(container.querySelector("[data-review-controls]")).toBe(controls);
    expect(screen.getByRole("button", { name: "Quick actions" })).toBe(trigger);
    expect(controls?.hasAttribute("inert")).toBe(false);
  },
);
