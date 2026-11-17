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
import { ReviewCardContent } from "./review-card-content";
import type { CSSProperties, ReactNode } from "react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { QuickAction } from "@/lib/quick-actions";
import { FileViewer } from "@/components/file-detail/file-viewer";
import { useQuickActions } from "@/stores/quick-actions-store";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import { useSidebarSide } from "@/stores/sidebar-store";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";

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
    useImageDetailCheckpoints: () => undefined,
    RenderFormat: { WEBP: 33 },
  };
});
vi.mock("@/components/file-detail/ratings-overlay", () => ({
  RatingsOverlay: () => null,
}));
vi.mock("@/components/file-detail/file-state-badge", () => ({
  FileStateBadge: () => null,
}));
vi.mock("@/components/file-detail/viewers/video-poster", () => ({
  VideoPoster: () => null,
}));
vi.mock("@/components/file-detail/viewers/audio-player-layout", () => ({
  AudioPlayerLayout: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/file-detail/viewers/media-swipe-card", () => {
  const Container = ({ children }: { children: ReactNode }) => children;
  return {
    MediaSwipeBoundary: Container,
    MediaSwipeViewport: Container,
    MediaSwipeSurface: Container,
    MediaSwipeUnderCard: () => null,
    useMediaSwipe: () => ({
      onReady: vi.fn(),
      swipe: { key: "fixture", isActiveCard: () => true, cancel: vi.fn() },
    }),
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
vi.mock("@vidstack/react", () => ({
  MediaPlayer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  MediaProvider: ({
    mediaProps,
  }: {
    mediaProps?: { style?: CSSProperties; className?: string };
  }) => (
    <div
      data-testid="player-media"
      style={mediaProps?.style}
      className={mediaProps?.className}
    />
  ),
  useMediaPlayer: () => null,
  useMediaState: () => mocks.fullscreen,
  Tooltip: {
    Root: ({ children }: { children: ReactNode }) => children,
    Trigger: ({ children }: { children: ReactNode }) => children,
    Content: () => null,
  },
}));
vi.mock("@vidstack/react/player/layouts/default", () => {
  const Layout = ({
    slots,
    video = false,
  }: {
    video?: boolean;
    slots?: {
      beforeSettingsMenu?: ReactNode;
      beforeFullscreenButton?: ReactNode;
      smallLayout?: {
        beforeSettingsMenu?: ReactNode;
        beforeFullscreenButton?: ReactNode;
      };
    };
  }) => {
    const activeSlots =
      video && mocks.smallLayout ? { ...slots, ...slots?.smallLayout } : slots;
    return (
      <div role="toolbar" aria-label="Player controls">
        {activeSlots?.beforeSettingsMenu}
        <button>Settings</button>
        {activeSlots?.beforeFullscreenButton}
        {video && <button>Fullscreen</button>}
      </div>
    );
  };
  return {
    DefaultVideoLayout: (props: Parameters<typeof Layout>[0]) => (
      <Layout {...props} video />
    ),
    DefaultAudioLayout: Layout,
    defaultLayoutIcons: {},
  };
});

let actions: ReturnType<typeof useQuickActions>;
beforeEach(() => {
  vi.clearAllMocks();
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
  });
});
afterEach(cleanup);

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
    const trigger = screen.getByRole("button", { name: "Quick actions" });
    expect(trigger.closest('[role="toolbar"]')).toBeTruthy();
    expect(trigger.classList.contains("vds-button")).toBe(true);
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
    if (surface === "details" && mode === "theater")
      fireEvent.click(screen.getByRole("button", { name: "Theater mode" }));
    fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Show file tags" }),
    );
    expect(state.result.current.sidebar.mobileOpen).toBe(true);
  },
);

test.each(["video/mp4", "audio/mpeg"])(
  "expands and collapses Review from %s controls",
  (mime) => {
    mocks.metadata.mime = mime;
    const state = renderHook(useReviewImmersiveMode);
    render(<ReviewCardContent fileId={42} isTop />);
    fireEvent.click(screen.getByRole("button", { name: "Theater mode" }));
    expect(state.result.current).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Exit theater mode" }));
    expect(state.result.current).toBe(false);
  },
);

test.each([false, true])(
  "matches File Details video control order in Review (compact: %s)",
  (smallLayout) => {
    mocks.smallLayout = smallLayout;
    const labels = () =>
      Array.from(
        screen.getByRole("toolbar").querySelectorAll("button"),
        (button) => button.getAttribute("aria-label") ?? button.textContent,
      );
    const details = render(<FileViewer data={mocks.metadata} />);
    const detailsLabels = labels();
    details.unmount();
    render(<ReviewCardContent fileId={42} isTop />);
    expect(labels()).toEqual(detailsLabels);
    expect(labels()).toEqual([
      ...(smallLayout
        ? ["Settings", "Quick actions"]
        : ["Quick actions", "Settings"]),
      "Zoom to fill",
      "Theater mode",
      "Fullscreen",
    ]);
  },
);

test("switches Review video between natural size and filling the container", () => {
  render(<ReviewCardContent fileId={42} isTop />);
  const media = screen.getByTestId("player-media");
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("480px");
  fireEvent.click(screen.getByRole("button", { name: "Zoom to fill" }));
  expect(media.style.width).toBe("100%");
  expect(media.style.height).toBe("100%");
  fireEvent.click(screen.getByRole("button", { name: "Fit to container" }));
  expect(media.style.width).toBe("640px");
  expect(media.style.height).toBe("480px");
});

test.each([
  { isTop: false, isExiting: false },
  { isTop: true, isExiting: true },
])(
  "omits active controls for inactive/exiting Review cards ($isTop/$isExiting)",
  (props) => {
    render(<ReviewCardContent fileId={42} {...props} />);
    expect(screen.queryByRole("button", { name: "Quick actions" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Theater mode" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zoom to fill" })).toBeNull();
  },
);
