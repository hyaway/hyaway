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
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import {
  DEFAULT_SWIPE_BINDINGS,
  getValidSwipeBindings,
} from "@/stores/review-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { ReviewSwipeDeckVisual } from "./review-swipe-deck";
import type { ComponentProps } from "react";
import type { ReviewCardContent } from "./review-card-content";
import type { ReviewSwipeCardProps } from "./review-swipe-card";
import type * as ManageFiles from "@/integrations/hydrus-api/queries/manage-files";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

vi.hoisted(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
const cards = new Map<number, ReviewSwipeCardProps>();
const metadata = new Map<number, FileMetadata>();
vi.mock("./review-swipe-card", () => ({
  ReviewSwipeCard: (props: ReviewSwipeCardProps) => {
    cards.set(props.fileId, props);
    return <div>{props.children(() => {})}</div>;
  },
}));
vi.mock("./review-card-content", () => ({
  ReviewCardContent: (props: ComponentProps<typeof ReviewCardContent>) => (
    <>
      <button
        aria-label={`Background ${props.fileId}`}
        onClick={props.background?.cycleImageBackground}
      >
        {props.background?.imageBackground}
      </button>
      {props.isTop && props.onFullscreenToggle && (
        <button onClick={props.onFullscreenToggle}>
          {props.fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
        </button>
      )}
    </>
  ),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", async (original) => ({
  ...(await original<typeof ManageFiles>()),
  useGetSingleFileMetadata: (id: number) => ({ data: metadata.get(id) }),
}));

const current: FileMetadata = {
  file_id: 42,
  mime: "image/png",
  width: 640,
  height: 360,
  thumbnail_width: 200,
  thumbnail_height: 112,
  duration: null,
  ext: "png",
  filetype_enum: 2,
  filetype_forced: false,
  filetype_human: "image",
  has_audio: false,
  hash: "test",
  num_frames: 1,
  num_words: null,
  size: 1000,
  blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
};
const next = {
  ...current,
  file_id: 43,
  blurhash: "LKO2?U%2Tw=w]~RBVZRi};RPxuwH",
};
let actions: ReturnType<typeof useFileViewerSettingsActions>;

beforeEach(() => {
  cards.clear();
  metadata.clear();
  metadata.set(42, current);
  metadata.set(43, next);
  metadata.set(44, { ...current, file_id: 44 });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.reset());
});
afterEach(() => {
  cleanup();
  act(() => actions.reset());
  vi.unstubAllGlobals();
});

function setup() {
  const props: ComponentProps<typeof ReviewSwipeDeckVisual> = {
    visibleFileIds: [42, 43],
    exitingCards: new Map(),
    gesturesEnabled: true,
    bindings: getValidSwipeBindings(DEFAULT_SWIPE_BINDINGS),
    canUndo: true,
    skipAnimationRef: { current: false },
    handleSwipe: vi.fn(),
    handleExitComplete: vi.fn(),
  };
  const rendered = render(<ReviewSwipeDeckVisual {...props} />);
  const viewport =
    rendered.container.querySelector<HTMLElement>("[data-review-deck]");
  if (!viewport) throw new Error("Review deck did not mount");
  const drag = (id: number, dragging: boolean) => {
    const callback = cards.get(id)?.onDragStateChange;
    if (!callback) throw new Error("Review drag state callback is missing");
    act(() => callback(id, dragging));
  };
  return { ...rendered, props, viewport, drag };
}

test("fullscreens the swipe deck and keeps it mounted across card changes", async () => {
  const requestFullscreen = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
    configurable: true,
    value: requestFullscreen,
  });
  try {
    const { viewport, props, rerender } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Enter fullscreen" }));
    await screen.findByRole("button", { name: "Exit fullscreen" });
    expect(requestFullscreen.mock.contexts).toEqual([viewport]);
    rerender(<ReviewSwipeDeckVisual {...props} visibleFileIds={[43, 44]} />);
    expect(
      viewport.contains(
        screen.getByRole("button", { name: "Exit fullscreen" }),
      ),
    ).toBe(true);
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
  }
});

test("keeps the stationary canvas neutral for image-only backgrounds", () => {
  act(() => actions.setFillCanvasBackground(false));
  const { viewport, drag } = setup();
  expect(viewport.style.backgroundColor).toBe("");
  drag(42, true);
  expect(viewport.style.backgroundColor).toBe("");
  drag(42, false);
  expect(viewport.style.backgroundColor).toBe("");
});

test("previews the next color and restores current color on cancellation without leaking into the following card", () => {
  act(() => actions.setFillCanvasBackground(true));
  const { viewport, drag, rerender, props } = setup();
  const currentColor = getAverageColorFromBlurhash(
    current.blurhash ?? undefined,
  );
  const nextColor = getAverageColorFromBlurhash(next.blurhash);
  expect(viewport.style.backgroundColor).toBe(currentColor);
  drag(42, true);
  expect(viewport.style.backgroundColor).toBe(nextColor);
  drag(42, false);
  expect(viewport.style.backgroundColor).toBe(currentColor);
  drag(42, true);
  rerender(
    <ReviewSwipeDeckVisual
      {...props}
      visibleFileIds={[43, 44]}
      exitingCards={new Map([[42, "left"]])}
    />,
  );
  expect(viewport.style.backgroundColor).toBe(nextColor);
  drag(42, false);
  expect(viewport.style.backgroundColor).toBe(nextColor);
  drag(43, true);
  const followingColor = getAverageColorFromBlurhash(
    current.blurhash ?? undefined,
  );
  expect(viewport.style.backgroundColor).toBe(followingColor);
  drag(42, false);
  expect(viewport.style.backgroundColor).toBe(followingColor);
  drag(43, false);
  expect(viewport.style.backgroundColor).toBe(nextColor);
});

test("shares background cycling across the deck and preserves it when the selected card changes", () => {
  act(() => actions.setFillCanvasBackground(true));
  const { viewport, props, rerender } = setup();
  fireEvent.click(screen.getByRole("button", { name: "Background 42" }));
  expect(
    screen.getByRole("button", { name: "Background 43" }).textContent,
  ).toBe("solid");
  expect(viewport.style.backgroundColor).toBe("");
  rerender(<ReviewSwipeDeckVisual {...props} visibleFileIds={[43, 44]} />);
  expect(
    screen.getByRole("button", { name: "Background 43" }).textContent,
  ).toBe("solid");
  fireEvent.click(screen.getByRole("button", { name: "Background 43" }));
  expect(viewport.style.backgroundColor).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "Background 43" }));
  expect(viewport.style.backgroundColor).toBe(
    getAverageColorFromBlurhash(next.blurhash),
  );
});

test("handles cold metadata and immediately removes fill when image-only mode is selected", () => {
  act(() => actions.setFillCanvasBackground(true));
  metadata.delete(43);
  const { viewport, drag, props, rerender } = setup();
  drag(42, true);
  expect(viewport.style.backgroundColor).toBe("");
  metadata.set(43, next);
  rerender(<ReviewSwipeDeckVisual {...props} visibleFileIds={[42, 43]} />);
  expect(viewport.style.backgroundColor).toBe(
    getAverageColorFromBlurhash(next.blurhash),
  );
  act(() => actions.setFillCanvasBackground(false));
  expect(viewport.style.backgroundColor).toBe("");
});

test.each([
  { mime: "application/x-krita", filled: true },
  { mime: "video/mp4", filled: false },
  { mime: "audio/mpeg", filled: false },
])(
  "limits the filled image backdrop to image media ($mime)",
  ({ mime, filled }) => {
    act(() => actions.setFillCanvasBackground(true));
    metadata.set(42, { ...current, mime });
    const { viewport } = setup();
    expect(viewport.style.backgroundColor).toBe(
      filled ? getAverageColorFromBlurhash(current.blurhash ?? undefined) : "",
    );
  },
);
