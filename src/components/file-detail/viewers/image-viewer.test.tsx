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
import { IconTags } from "@tabler/icons-react";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import { MEDIA_SWIPE_TINT_MAX_OPACITY } from "@/lib/swipe-card-constants";
import { FileQuickActionsMenu } from "@/components/file-actions/file-quick-actions-menu";
import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";
import { ImageViewer } from "./image-viewer";
import type { ImageDetailCheckpoint } from "@/hooks/use-progressive-image-source";
import type { ImageSwipeNavigation } from "./use-image-swipe";

const { notifyError, openTags } = vi.hoisted(() => ({
  openTags: vi.fn(),
  notifyError: vi.fn<
    (
      message: string,
      options?: {
        action?: { label: string; onClick: () => void };
      },
    ) => void
  >(),
}));
vi.mock("sonner", () => ({ toast: { error: notifyError } }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/file-actions/file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => null,
}));
vi.mock("@/components/file-detail/ratings-overlay", () => ({
  RatingsOverlay: () => null,
}));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  useFileItemActions: () => ({
    getCommand: () => ({
      id: "showTags",
      label: "Show file tags",
      icon: IconTags,
      onClick: openTags,
    }),
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: undefined, isError: false }),
}));

const STAGE_WIDTH = 1516;
const STAGE_HEIGHT = 1001;
const IMAGE_WIDTH = 1100;
const IMAGE_HEIGHT = 770;
let stageSize = { width: STAGE_WIDTH, height: STAGE_HEIGHT };
let viewerSettings: ReturnType<typeof useFileViewerSettingsActions>;
const resizeCallbacks: Array<() => void> = [];

beforeEach(() => {
  vi.clearAllMocks();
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
  stageSize = { width: STAGE_WIDTH, height: STAGE_HEIGHT };
  resizeCallbacks.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resizeCallbacks.push(callback);
      }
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
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    () => stageSize.width,
  );
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockImplementation(
    () => stageSize.height,
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(
    IMAGE_WIDTH,
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
    IMAGE_HEIGHT,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    IMAGE_WIDTH,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    IMAGE_HEIGHT,
  );
  viewerSettings = renderHook(useFileViewerSettingsActions).result.current;
  act(() => viewerSettings.reset());
});

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
  Reflect.deleteProperty(document, "fullscreenElement");
  Reflect.deleteProperty(document, "exitFullscreen");
  Reflect.deleteProperty(document, "timeline");
  act(() => viewerSettings.reset());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test.each(["inline", "theater", "fullscreen"] as const)(
  "prioritizes only the visible image in %s mode",
  async (mode) => {
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/image.png"
        onLoad={vi.fn()}
        onError={vi.fn()}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode !== "inline") {
      fireEvent.keyDown(window, { key: mode === "theater" ? "t" : "f" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const images = screen.getAllByAltText("File 42");
    const highPriority = images.filter(
      (image) => image.getAttribute("fetchpriority") === "high",
    );
    expect(highPriority).toHaveLength(1);
    expect(highPriority[0].closest("[data-viewer-overlay]")).toBe(
      mode === "inline"
        ? null
        : container.querySelector("[data-viewer-overlay]"),
    );
    for (const image of images.filter((node) => node !== highPriority[0])) {
      expect(image.getAttribute("fetchpriority")).toBe("low");
    }
  },
);

test.each(["inline", "theater", "fullscreen"] as const)(
  "keeps quick actions in the stationary %s image toolbar",
  async (mode) => {
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/image.png"
        onLoad={vi.fn()}
        onError={vi.fn()}
        quickActions={(viewerMode) => (
          <button>Quick actions ({viewerMode})</button>
        )}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode !== "inline") {
      fireEvent.keyDown(window, { key: mode === "theater" ? "t" : "f" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const toolbar = container.querySelector(
      `[data-viewer-controls="${mode === "inline" ? "inline" : "overlay"}"]`,
    );
    const quickAction = toolbar?.querySelector("button");
    expect(quickAction?.textContent).toBe(`Quick actions (${mode})`);
    expect(quickAction?.closest("[data-swipe-card]")).toBeNull();
  },
);

test.each(["inline", "theater"] as const)(
  "waits for native fullscreen to exit before switching an image to %s",
  async (target) => {
    let fullscreen: Element | null = null;
    let finishExit = () => {};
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
      value: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finishExit = () => {
              fullscreen = null;
              document.dispatchEvent(new Event("fullscreenchange"));
              resolve();
            };
          }),
      ),
    });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/image.png"
        onLoad={vi.fn()}
        onError={vi.fn()}
        quickActions={(mode) => <span data-mode-indicator={mode} />}
      />,
    );
    fireEvent.keyDown(window, { key: "f" });
    await act(() => Promise.resolve());
    fireEvent.keyDown(window, { key: target === "inline" ? "Escape" : "t" });
    try {
      expect(document.exitFullscreen).toHaveBeenCalledOnce();
      expect(
        container.querySelector('[data-mode-indicator="fullscreen"]'),
      ).not.toBeNull();
    } finally {
      await act(() => Promise.resolve(finishExit()));
    }
    expect(
      container.querySelector(`[data-mode-indicator="${target}"]`),
    ).not.toBeNull();
  },
);

test("tapping quick actions then its tag item does not double-tap the image", async () => {
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
      quickActions={
        <FileQuickActionsMenu
          data={{
            file_id: 42,
            hash: "a".repeat(64),
            mime: "image/png",
            ext: "png",
            filetype_human: "PNG",
          }}
          buttons={[{ id: "tags", action: { type: "showTags" } }]}
        />
      }
    />,
  );
  fireEvent.load(screen.getByAltText("File 42"));
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  fireEvent.touchStart(trigger, {
    touches: [{ clientX: 100, clientY: 100 }],
  });
  fireEvent.touchEnd(trigger, {
    touches: [],
    changedTouches: [{ clientX: 100, clientY: 100 }],
  });
  fireEvent.click(trigger);
  await act(() => vi.advanceTimersByTimeAsync(50));
  const tags = screen.getByRole("menuitem", { name: "Show file tags" });
  fireEvent.touchStart(tags, {
    touches: [{ clientX: 110, clientY: 90 }],
  });
  fireEvent.touchEnd(tags, {
    touches: [],
    changedTouches: [{ clientX: 110, clientY: 90 }],
  });
  fireEvent.click(tags);
  expect(openTags).toHaveBeenCalledOnce();
  expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
});

test("toolbar touches reset pending taps while image double-taps still enter theater", () => {
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
    />,
  );
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  const control = screen
    .getByTitle("Cycle background (B)")
    .querySelector("svg");
  if (!control) throw new Error("Background control icon did not mount");
  const tap = (target: Element) => {
    fireEvent.touchStart(target, {
      touches: [{ clientX: 100, clientY: 100 }],
    });
    fireEvent.touchEnd(target, {
      touches: [],
      changedTouches: [{ clientX: 100, clientY: 100 }],
    });
  };
  tap(image);
  tap(control);
  expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
  tap(image);
  expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
  tap(image);
  expect(container.querySelector("[data-viewer-overlay]")).not.toBeNull();
});

test.each([
  { mode: "inline", background: "average" },
  { mode: "inline", background: "checkerboard" },
  { mode: "inline", background: "solid" },
  { mode: "theater", background: "average" },
  { mode: "theater", background: "checkerboard" },
  { mode: "theater", background: "solid" },
] as const)(
  "keeps $background on the moving card, not the $mode viewport",
  async ({ mode, background }) => {
    act(() => {
      viewerSettings.setImageBackground(background);
      viewerSettings.setFillCanvasBackground(true);
    });
    const { container } = render(
      <ImageViewer
        fileId={42}
        fileUrl="/image.png"
        blurhash="LEHV6nWB2yk8pyo0adR*.7kCMdnj"
        onLoad={vi.fn()}
        onError={vi.fn()}
        navigation={{
          previous: { fileId: 41 },
          next: { fileId: 43 },
          navigate: vi.fn().mockResolvedValue(undefined),
        }}
      />,
    );
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const viewport = container.querySelector<HTMLElement>(
      mode === "inline" ? "[data-image-swipe]" : "[data-viewer-overlay] > div",
    );
    const card = viewport?.querySelector<HTMLElement>("[data-swipe-card]");
    if (!viewport || !card)
      throw new Error("Viewer viewport or card did not mount");
    expect(viewport.style.backgroundColor).toBe("");
    expect(viewport.classList.contains("bg-background")).toBe(true);
    expect(viewport.className).not.toContain("checkerboard");
    const layer = card.querySelector<HTMLElement>(
      "[data-swipe-card-background]",
    );
    expect(layer?.style.opacity).toBe("");
    expect(card.className).not.toContain("bg-background");
    expect(card.style.backgroundColor).toBe("");
    expect(card.style.opacity).toBe("");
    expect(card.querySelector("img")?.style.opacity).toBe("");
    if (background === "average")
      expect(layer?.style.backgroundColor).not.toBe("");
    else if (background === "checkerboard")
      expect(layer?.className).toContain("checkerboard");
    else expect(layer?.classList.contains("bg-background")).toBe(true);
  },
);

async function openViewer(navigation?: ImageSwipeNavigation) {
  const { container, rerender } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={navigation}
    />,
  );
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));

  const wrapper = container.querySelector<HTMLElement>(
    "[data-viewer-overlay] .react-transform-wrapper",
  );
  const content = container.querySelector<HTMLElement>(
    "[data-viewer-overlay] .react-transform-component",
  );
  if (!wrapper || !content) throw new Error("Image overlay did not mount");
  return { wrapper, content, container, rerender };
}

test.each(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"])(
  "keeps %s in the context menu instead of panning the image",
  async (key) => {
    const { wrapper, content } = await openViewer();
    fireEvent.doubleClick(wrapper);
    await act(() => vi.advanceTimersByTimeAsync(400));
    const before = getTransform(content);
    render(
      <ContextMenu>
        <ContextMenuButtonTrigger>Quick actions</ContextMenuButtonTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Menu action</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
    await act(() => vi.advanceTimersByTimeAsync(50));
    const menuItem = screen.getByRole("menuitem", { name: "Menu action" });
    act(() => menuItem.focus());
    fireEvent.keyDown(menuItem, { key });
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(getTransform(content)).toEqual(before);
    expect(screen.getByRole("menu")).toBeTruthy();
    expect(document.activeElement).toBe(menuItem);
    fireEvent.keyDown(menuItem, { key: "Escape" });
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(screen.queryByRole("menu")).toBeNull();
    fireEvent.keyDown(window, { key });
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(getTransform(content)).not.toEqual(before);
  },
);

function progressiveViewer({
  width = 4400,
  height = 3080,
  previewWidth = 2200,
  previewHeight = 1540,
  checkpoints,
}: {
  width?: number;
  height?: number;
  previewWidth?: number;
  previewHeight?: number;
  checkpoints?: ReadonlyArray<ImageDetailCheckpoint>;
} = {}) {
  const originals: Array<HTMLImageElement> = [];
  const decodes: Array<Promise<void>> = [];
  const finishDecodes: Array<() => void> = [];
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal(
    "Image",
    vi.fn(function () {
      const image = document.createElement("img");
      const decoded = new Promise<void>((resolve) =>
        finishDecodes.push(resolve),
      );
      Object.defineProperty(image, "decode", { value: () => decoded });
      originals.push(image);
      decodes.push(decoded);
      return image;
    }),
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
    height,
  );
  vi.spyOn(
    HTMLImageElement.prototype,
    "naturalWidth",
    "get",
  ).mockImplementation(function (this: HTMLImageElement) {
    return this.getAttribute("src") === "/optimized.webp"
      ? previewWidth
      : width;
  });
  vi.spyOn(
    HTMLImageElement.prototype,
    "naturalHeight",
    "get",
  ).mockImplementation(function (this: HTMLImageElement) {
    return this.getAttribute("src") === "/optimized.webp"
      ? previewHeight
      : height;
  });
  const props = {
    fileId: 42,
    fileUrl: "/original.png",
    width,
    height,
    checkpoints,
    optimizedImage: {
      url: "/optimized.webp",
      width: previewWidth,
      height: previewHeight,
      onLoad: vi.fn(),
      onError: vi.fn(),
    },
    onLoad: vi.fn(),
    onError: vi.fn(),
  };
  const rendered = render(<ImageViewer {...props} />);
  const finishOriginal = async (index = 0) => {
    fireEvent.load(originals[index]);
    await act(() => {
      finishDecodes[index]();
      return decodes[index];
    });
  };
  return { ...rendered, props, originals, finishOriginal };
}

test.each(["inline", "theater", "fullscreen"])(
  "selects checkpoint detail and then the original in %s without shifting geometry",
  async (mode) => {
    const { container, originals, finishOriginal } = progressiveViewer({
      width: 8000,
      height: 4000,
      previewWidth: 1000,
      previewHeight: 500,
      checkpoints: [
        {
          key: "half",
          url: "/detail.webp",
          width: 4000,
          height: 2000,
          onLoad: vi.fn(),
          onError: vi.fn(),
        },
      ],
    });
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode === "inline") fireEvent.keyDown(window, { key: "z" });
    else {
      if (mode === "fullscreen")
        Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
          configurable: true,
          value: vi.fn().mockResolvedValue(undefined),
        });
      fireEvent.keyDown(window, { key: mode === "theater" ? "t" : "f" });
      await act(() => vi.advanceTimersByTimeAsync(500));
      expect(originals).toHaveLength(0);
      const wrapper = container.querySelector(
        "[data-viewer-overlay] .react-transform-wrapper",
      );
      if (!wrapper) throw new Error("Overlay missing");
      fireEvent.wheel(wrapper, { deltaY: -1, clientX: 700, clientY: 300 });
      await act(() => vi.advanceTimersByTimeAsync(300));
    }
    expect(originals).toHaveLength(1);
    expect(originals[0].getAttribute("src")).toBe("/detail.webp");
    const image =
      mode === "inline"
        ? screen.getByAltText("File 42")
        : container.querySelector<HTMLImageElement>(
            "[data-viewer-overlay] .react-transform-component img",
          );
    if (!image) throw new Error("Image missing");
    const before = image.getAttribute("style");
    await finishOriginal();
    fireEvent.load(image);
    expect(image.getAttribute("src")).toBe("/detail.webp");
    expect(image.getAttribute("style")).toBe(before);
    if (mode === "inline") {
      act(() => {
        stageSize.width = 6000;
        for (const resize of resizeCallbacks) resize();
      });
    } else fireEvent.click(screen.getByRole("button", { name: "1x" }));
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(originals).toHaveLength(2);
    expect(originals[1].getAttribute("src")).toBe("/original.png");
    expect(image.getAttribute("src")).toBe("/detail.webp");
    await finishOriginal(1);
    expect(image.getAttribute("src")).toBe("/original.png");
  },
);

test.each(["theater", "fullscreen"])(
  "keeps original-size zoom geometry and pan while upgrading a progressive %s image",
  async (mode) => {
    const { container, props, originals, finishOriginal } = progressiveViewer();
    const first = screen.getByAltText("File 42");
    expect(first.getAttribute("src")).toBe("/optimized.webp");
    expect(
      container.querySelector("[data-swipe-active-preview]"),
    ).not.toBeNull();
    fireEvent.load(first);
    expect(container.querySelector("[data-swipe-active-preview]")).toBeNull();
    if (mode === "fullscreen") {
      Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
        configurable: true,
        value: vi.fn().mockResolvedValue(undefined),
      });
      fireEvent.keyDown(window, { key: "f" });
    } else fireEvent.keyDown(window, { key: "t" });
    await act(() => vi.advanceTimersByTimeAsync(500));
    const wrapper = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-wrapper",
    );
    const content = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-component",
    );
    const image = content?.querySelector("img");
    if (!wrapper || !content || !image)
      throw new Error("Progressive overlay did not mount");
    fireEvent.load(image);
    const fit = Math.min(
      1,
      stageSize.width / props.width,
      stageSize.height / props.height,
    );
    expect(getTransform(content).scale).toBeCloseTo(fit);
    expect(image.style.width).toBe(`${props.width}px`);
    expect(image.style.height).toBe(`${props.height}px`);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    expect(originals).toHaveLength(0);
    expect(
      screen.queryByRole("status", { name: "Loading image detail" }),
    ).toBeNull();
    fireEvent.doubleClick(wrapper);
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(originals).toHaveLength(1);
    await act(() => vi.advanceTimersByTimeAsync(200));
    const loading = screen.getByRole("status", {
      name: "Loading image detail",
    });
    expect(loading.closest("[data-viewer-overlay]")).not.toBeNull();
    expect(loading.closest("[data-viewer-controls]")).toBeNull();
    expect(loading.classList.contains("absolute")).toBe(true);
    expect(content.contains(loading)).toBe(false);
    expect(
      screen.getAllByRole("status", { name: "Loading image detail" }),
    ).toHaveLength(1);
    expect(getTransform(content).scale).toBeCloseTo(1);
    expect(image.getAttribute("src")).toBe("/optimized.webp");
    fireEvent.mouseDown(wrapper, {
      clientX: 700,
      clientY: 300,
      button: 0,
      buttons: 1,
    });
    fireEvent.mouseMove(window, { clientX: 600, clientY: 200, buttons: 1 });
    fireEvent.mouseUp(window, { clientX: 600, clientY: 200, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(500));
    const before = getTransform(content);
    await finishOriginal();
    expect(
      screen.queryByRole("status", { name: "Loading image detail" }),
    ).toBeNull();
    expect(content.querySelector("img")).toBe(image);
    expect(image.getAttribute("src")).toBe("/original.png");
    fireEvent.load(image);
    await act(() => vi.advanceTimersByTimeAsync(20));
    expect(
      container.querySelector("[data-viewer-overlay] .react-transform-wrapper"),
    ).toBe(wrapper);
    expect(getTransform(content)).toEqual(before);
    expect(
      screen.getByRole("button", { name: "1x" }).getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.keyDown(window, { key: "0" });
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(getTransform(content).scale).toBeCloseTo(fit);
    expect(image.getAttribute("src")).toBe("/original.png");
    expect(originals).toHaveLength(1);
  },
);

test("coalesces overlay wheel zoom to the final level and does not reset the wait for panning", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, stageSize.width, stageSize.height),
  );
  const { container, originals } = progressiveViewer({
    width: 8000,
    height: 4000,
    previewWidth: 1000,
    previewHeight: 500,
    checkpoints: [
      {
        key: "middle",
        url: "/middle.webp",
        width: 4000,
        height: 2000,
        onLoad: vi.fn(),
        onError: vi.fn(),
      },
    ],
  });
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));
  const wrapper = container.querySelector(
    "[data-viewer-overlay] .react-transform-wrapper",
  );
  if (!wrapper) throw new Error("Overlay missing");
  fireEvent.wheel(wrapper, { deltaY: -1, clientX: 700, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(originals).toHaveLength(0);
  fireEvent.wheel(wrapper, { deltaY: -1000, clientX: 700, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(originals).toHaveLength(0);
  fireEvent.mouseDown(wrapper, {
    clientX: 700,
    clientY: 300,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 600, clientY: 250, buttons: 1 });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(originals).toHaveLength(1);
  expect(originals[0].getAttribute("src")).toBe("/original.png");
  fireEvent.mouseUp(window, { clientX: 600, clientY: 250, button: 0 });
});

test.each(["0", "Fit", "double-click"])(
  "clears queued wheel detail when returning to Fit with %s",
  async (input) => {
    const { container, originals } = progressiveViewer();
    fireEvent.load(screen.getByAltText("File 42"));
    fireEvent.keyDown(window, { key: "t" });
    await act(() => vi.advanceTimersByTimeAsync(500));
    const wrapper = container.querySelector(
      "[data-viewer-overlay] .react-transform-wrapper",
    );
    if (!wrapper) throw new Error("Overlay missing");
    fireEvent.wheel(wrapper, { deltaY: -1000, clientX: 700, clientY: 300 });
    await act(() => vi.advanceTimersByTimeAsync(50));
    expect(originals).toHaveLength(0);
    if (input === "0") fireEvent.keyDown(window, { key: "0" });
    else if (input === "Fit")
      fireEvent.click(screen.getByRole("button", { name: "Fit" }));
    else fireEvent.doubleClick(wrapper);
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(originals).toHaveLength(0);
  },
);

test("1x bypasses an unsettled wheel request and does not later start queued work", async () => {
  const { container, originals } = progressiveViewer();
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));
  const wrapper = container.querySelector(
    "[data-viewer-overlay] .react-transform-wrapper",
  );
  if (!wrapper) throw new Error("Overlay missing");
  fireEvent.wheel(wrapper, { deltaY: -1, clientX: 700, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(50));
  fireEvent.click(screen.getByRole("button", { name: "1x" }));
  expect(originals).toHaveLength(1);
  expect(originals[0].getAttribute("src")).toBe("/original.png");
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(originals).toHaveLength(1);
});

test.each(["wheel", "pinch", "+", "z", "1x"])(
  "requests original detail through the progressive %s zoom surface",
  async (action) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, stageSize.width, stageSize.height),
    );
    const { container, originals } = progressiveViewer();
    fireEvent.load(screen.getByAltText("File 42"));
    fireEvent.keyDown(window, { key: "t" });
    await act(() => vi.advanceTimersByTimeAsync(500));
    const wrapper = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-wrapper",
    );
    if (!wrapper) throw new Error("Overlay wrapper did not mount");
    expect(originals).toHaveLength(0);
    if (action === "wheel")
      fireEvent.wheel(wrapper, { deltaY: -1000, clientX: 700, clientY: 300 });
    else if (action === "pinch") {
      const touch = (clientX: number, identifier: number) => ({
        clientX,
        clientY: 300,
        pageX: clientX,
        pageY: 300,
        identifier,
      });
      fireEvent.touchStart(wrapper, {
        touches: [touch(600, 1), touch(800, 2)],
      });
      fireEvent.touchMove(wrapper, {
        touches: [touch(400, 1), touch(1000, 2)],
      });
      fireEvent.touchEnd(wrapper, {
        touches: [],
        changedTouches: [touch(400, 1), touch(1000, 2)],
      });
    } else if (action === "1x")
      fireEvent.click(screen.getByRole("button", { name: "1x" }));
    else fireEvent.keyDown(window, { key: action });
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(originals).toHaveLength(1);
  },
);

test.each(["click", "keyboard", "default"])(
  "requests the original on inline expansion via %s even within the preview pixel budget",
  async (input) => {
    if (input === "default") act(() => viewerSettings.setStartExpanded(true));
    const { originals, finishOriginal } = progressiveViewer();
    const image = screen.getByAltText("File 42");
    fireEvent.load(image);

    if (input !== "default") {
      expect(originals).toHaveLength(0);
      if (input === "click") fireEvent.click(image);
      else fireEvent.keyDown(window, { key: "z" });
    }
    expect(stageSize.width).toBeLessThan(2200);
    expect(originals).toHaveLength(1);
    expect(image.getAttribute("src")).toBe("/optimized.webp");
    expect(
      screen.queryByRole("status", { name: "Loading image detail" }),
    ).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(200));
    const loading = screen.getByRole("status", {
      name: "Loading image detail",
    });
    expect(loading.closest("[data-viewer-overlay]")).toBeNull();
    expect(loading.closest("[data-viewer-controls]")).toBeNull();
    expect(loading.classList.contains("fixed")).toBe(true);
    expect(
      screen.getAllByRole("status", { name: "Loading image detail" }),
    ).toHaveLength(1);
    const style = image.getAttribute("style");
    await finishOriginal();
    expect(
      screen.queryByRole("status", { name: "Loading image detail" }),
    ).toBeNull();
    fireEvent.load(image);
    expect(image.getAttribute("src")).toBe("/original.png");
    expect(image.getAttribute("style")).toBe(style);
  },
);

test.each([
  { width: 1140, height: 1734 },
  { width: 2000, height: 800 },
])(
  "keeps expanded $width x $height preview sizing through swipe and image handoff",
  async ({ width, height }) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const props = {
      fileId: 42,
      fileUrl: "/current.png",
      width: 1001,
      height: 1600,
      optimizedImage: {
        url: "/current-preview.webp",
        width: 500,
        height: 800,
        onLoad: vi.fn(),
        onError: vi.fn(),
      },
      onLoad: vi.fn(),
      onError: vi.fn(),
      navigation: {
        previous: null,
        next: {
          fileId: 43,
          metadata: {
            file_id: 43,
            mime: "image/png",
            width,
            height,
            thumbnail_width: 200,
            thumbnail_height: 200,
            duration: null,
            ext: "png",
            filetype_enum: 2,
            filetype_forced: false,
            filetype_human: "image",
            has_audio: false,
            hash: "next-image-hash",
            num_frames: 1,
            num_words: null,
            size: 1000,
            blurhash: null,
          },
        },
        navigate,
      },
    };
    const { container, rerender } = render(<ImageViewer {...props} />);
    const image = screen.getByAltText("File 42");
    fireEvent.load(image);
    fireEvent.click(image);

    const expectExpandedPreview = (selector: string) => {
      const preview = container.querySelector(selector);
      const previewImage = preview?.querySelector("img");
      if (!preview || !previewImage)
        throw new Error("Expanded swipe preview did not mount");
      expect(previewImage.style.width).toBe(`min(${width}px, 100%)`);
      expect(previewImage.style.height).toBe("auto");
      expect(previewImage.style.aspectRatio).toBe(`${width} / ${height}`);
      expect(previewImage.classList.contains("max-h-full")).toBe(false);
      expect(preview.classList.contains("@container-size")).toBe(false);
      expect(preview.classList.contains("inset-0")).toBe(false);
      expect(preview.classList.contains("min-h-(--viewer-height)")).toBe(true);
    };

    fireEvent.mouseDown(image, {
      clientX: 800,
      clientY: 500,
      button: 0,
      buttons: 1,
    });
    fireEvent.mouseMove(window, {
      clientX: 400,
      clientY: 500,
      buttons: 1,
    });
    expectExpandedPreview('[data-swipe-preview="43"]');
    fireEvent.mouseUp(window, {
      clientX: 400,
      clientY: 500,
      button: 0,
    });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
    expectExpandedPreview('[data-swipe-active-preview="43"]');

    rerender(
      <ImageViewer
        {...props}
        fileId={43}
        fileUrl="/next.png"
        width={width}
        height={height}
        optimizedImage={{
          ...props.optimizedImage,
          url: "/next-preview.webp",
          width: width / 2,
          height: height / 2,
        }}
      />,
    );
    expectExpandedPreview('[data-swipe-active-preview="43"]');
    const nextImage = screen.getAllByAltText("File 43")[0];
    expect(nextImage.style.width).toBe(`min(${width}px, 100%)`);
    expect(nextImage.style.height).toBe("auto");
    expect(nextImage.style.aspectRatio).toBe(`${width} / ${height}`);
    fireEvent.load(nextImage);
    expect(container.querySelector("[data-swipe-active-preview]")).toBeNull();
  },
);

test("requests the next original when navigating with inline expansion active", async () => {
  act(() => viewerSettings.setStartExpanded(true));
  const { props, originals, rerender } = progressiveViewer();
  expect(originals).toHaveLength(1);

  rerender(
    <ImageViewer
      {...props}
      fileId={43}
      fileUrl="/next.png"
      optimizedImage={{ ...props.optimizedImage, url: "/next-preview.webp" }}
    />,
  );
  expect(originals).toHaveLength(2);
  expect(originals[0].getAttribute("src")).toBeNull();
  expect(originals[1].getAttribute("src")).toBe("/next.png");
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(
    screen.getAllByRole("status", { name: "Loading image detail" }),
  ).toHaveLength(1);
  rerender(
    <ImageViewer
      {...props}
      fileId={44}
      fileUrl="/ordinary.png"
      optimizedImage={undefined}
    />,
  );
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
});

test("does not flash a loading outline when expanded-inline detail finishes within 200 ms", async () => {
  const { originals, finishOriginal } = progressiveViewer();
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "z" });
  expect(originals).toHaveLength(1);
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(100));
  await finishOriginal();
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
});

test("keeps expanded inline portrait geometry stable while loading its original", async () => {
  const { props, originals, finishOriginal } = progressiveViewer({
    width: 4000,
    height: 8000,
    previewWidth: 720,
    previewHeight: 1440,
  });
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  expect(originals).toHaveLength(0);
  fireEvent.click(image);
  expect(originals).toHaveLength(1);
  expect(image.style.width).toBe(`min(${props.width}px, 100%)`);
  expect(image.style.height).toBe("auto");
  const style = image.getAttribute("style");
  await finishOriginal();
  fireEvent.load(image);
  expect(image.getAttribute("src")).toBe("/original.png");
  expect(image.getAttribute("style")).toBe(style);
});

test("keeps an optimized image usable when the requested original fails", async () => {
  const { props, originals } = progressiveViewer();
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));
  fireEvent.keyDown(window, { key: "z" });
  expect(originals).toHaveLength(1);
  fireEvent.error(originals[0]);
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  expect(props.onError).toHaveBeenCalledOnce();
  expect(notifyError).toHaveBeenCalledWith(
    "Could not load original image",
    expect.anything(),
  );
  expect(
    screen.getByRole("button", { name: "Fit" }).hasAttribute("disabled"),
  ).toBe(false);
  expect(
    screen
      .getAllByAltText("File 42")
      .every((node) => node.getAttribute("src") === "/optimized.webp"),
  ).toBe(true);
});

test("allows swipe navigation while the initial progressive image is still loading", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 300),
  );
  const { container, props, rerender, originals } = progressiveViewer();
  const navigate = vi.fn().mockResolvedValue(undefined);
  rerender(
    <ImageViewer
      {...props}
      navigation={{ previous: null, next: { fileId: 43 }, navigate }}
    />,
  );
  const viewport = container.querySelector("[data-image-swipe]");
  if (!viewport) throw new Error("Initial progressive viewport did not mount");
  expect(container.querySelector("[data-swipe-active-preview]")).not.toBeNull();
  fireEvent.mouseDown(viewport, {
    clientX: 250,
    clientY: 100,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 120, clientY: 125, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 120, clientY: 125, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(20));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  expect(originals).toHaveLength(0);
});

test("keeps progressive geometry and readiness while refreshed original credentials retry", async () => {
  const { container, props, originals, rerender } = progressiveViewer();
  fireEvent.load(screen.getByAltText("File 42"));
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));
  fireEvent.keyDown(window, { key: "z" });
  const content = container.querySelector<HTMLElement>(
    "[data-viewer-overlay] .react-transform-component",
  );
  if (!content) throw new Error("Progressive overlay did not mount");
  const before = getTransform(content);
  expect(originals).toHaveLength(1);
  rerender(<ImageViewer {...props} fileUrl="/original.png?auth=new" />);
  expect(originals).toHaveLength(2);
  expect(originals[0].getAttribute("src")).toBeNull();
  expect(getTransform(content)).toEqual(before);
  expect(content.querySelector("img")?.getAttribute("src")).toBe(
    "/optimized.webp",
  );
  expect(
    screen.getByRole("button", { name: "Fit" }).hasAttribute("disabled"),
  ).toBe(false);
});

test("offers an explicit original load when the initial optimized source fails", async () => {
  const { props, originals, finishOriginal } = progressiveViewer();
  const image = screen.getByAltText("File 42");
  fireEvent.error(image);
  expect(props.optimizedImage.onError).toHaveBeenCalledOnce();
  expect(notifyError).toHaveBeenCalledWith(
    "Could not load optimized image",
    expect.objectContaining({
      action: expect.objectContaining({ label: "Load original" }),
    }),
  );
  act(() => notifyError.mock.lastCall?.[1]?.action?.onClick());
  expect(originals).toHaveLength(1);
  await finishOriginal();
  fireEvent.load(image);
  expect(image.getAttribute("src")).toBe("/original.png");
});

test("does not remove the theater image during rapid source changes", async () => {
  const { wrapper, container, rerender } = await openViewer();
  const image = wrapper.querySelector("img");
  for (const fileId of [43, 44, 45]) {
    rerender(
      <ImageViewer
        fileId={fileId}
        fileUrl={`/image-${fileId}.png`}
        onLoad={vi.fn()}
        onError={vi.fn()}
      />,
    );
    expect(
      container.querySelector("[data-viewer-overlay] .react-transform-wrapper"),
    ).toBe(wrapper);
    expect(wrapper.querySelector("img")).toBe(image);
    expect(image?.getAttribute("src")).toBe(`/image-${fileId}.png`);
  }
});

test.each([
  { mode: "theater", badgeVisible: false },
  { mode: "theater", badgeVisible: true },
  { mode: "fullscreen", badgeVisible: false },
  { mode: "fullscreen", badgeVisible: true },
])(
  "silently fits the next $mode image when the previous zoom badge is visible=$badgeVisible",
  async ({ mode, badgeVisible }) => {
    const { container, rerender } = await openViewer();
    if (mode === "fullscreen") {
      Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
        configurable: true,
        value: vi.fn().mockResolvedValue(undefined),
      });
      fireEvent.keyDown(window, { key: "f" });
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(
        container
          .querySelector(
            '[data-viewer-controls="overlay"] [title="Fullscreen (F)"]',
          )
          ?.getAttribute("aria-pressed"),
      ).toBe("true");
    }
    const currentWrapper = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-wrapper",
    );
    const currentContent = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-component",
    );
    if (!currentWrapper || !currentContent)
      throw new Error("Overlay image did not mount");
    fireEvent.doubleClick(currentWrapper);
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(screen.queryByText(/^\d+\.\d{2}×$/)).not.toBeNull();
    if (!badgeVisible) {
      await act(() => vi.advanceTimersByTimeAsync(1100));
      expect(screen.queryByText(/^\d+\.\d{2}×$/)).toBeNull();
    }
    rerender(
      <ImageViewer
        fileId={43}
        fileUrl="/next-image.png"
        onLoad={vi.fn()}
        onError={vi.fn()}
      />,
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      IMAGE_WIDTH * 2,
    );
    vi.spyOn(
      HTMLImageElement.prototype,
      "naturalHeight",
      "get",
    ).mockReturnValue(IMAGE_HEIGHT * 2);
    const image =
      container.querySelector<HTMLImageElement>('img[alt="File 43"]');
    if (!image) throw new Error("Navigated image did not mount");
    fireEvent.load(image);
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(getTransform(currentContent).scale).toBeLessThan(1);
    expect(screen.queryByText(/^\d+\.\d{2}×$/)).toBeNull();
    fireEvent.doubleClick(currentWrapper);
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(screen.queryByText(/^\d+\.\d{2}×$/)).not.toBeNull();
  },
);

test.each(["wheel", "pinch", "double click", "+", "-", "0", "z", "Fit", "1x"])(
  "still shows zoom feedback for manual %s zoom",
  async (action) => {
    stageSize.height = 500;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, stageSize.width, stageSize.height),
    );
    const { wrapper, content } = await openViewer();
    expect(screen.queryByText(/^\d+\.\d{2}×$/)).toBeNull();
    if (["-", "0", "Fit"].includes(action)) {
      fireEvent.doubleClick(wrapper);
      await act(() => vi.advanceTimersByTimeAsync(1500));
      expect(screen.queryByText(/^\d+\.\d{2}×$/)).toBeNull();
    }
    const previousScale = getTransform(content).scale;
    if (action === "wheel") {
      fireEvent.wheel(wrapper, { deltaY: -500, clientX: 700, clientY: 300 });
    } else if (action === "pinch") {
      const touch = (clientX: number, identifier: number) => ({
        clientX,
        clientY: 300,
        pageX: clientX,
        pageY: 300,
        identifier,
      });
      fireEvent.touchStart(wrapper, {
        touches: [touch(600, 1), touch(800, 2)],
      });
      fireEvent.touchMove(wrapper, { touches: [touch(500, 1), touch(900, 2)] });
      fireEvent.touchEnd(wrapper, {
        touches: [],
        changedTouches: [touch(500, 1), touch(900, 2)],
      });
    } else if (action === "double click") {
      fireEvent.doubleClick(wrapper);
    } else if (action === "Fit" || action === "1x") {
      fireEvent.click(screen.getByRole("button", { name: action }));
    } else {
      fireEvent.keyDown(window, { key: action });
    }
    await act(() => vi.advanceTimersByTimeAsync(400));
    expect(
      Math.abs(getTransform(content).scale - previousScale),
    ).toBeGreaterThan(0.01);
    expect(screen.queryByText(/^\d+\.\d{2}×$/)).not.toBeNull();
  },
);

test.each(["inline", "theater"] as const)(
  "keeps the selected canvas fill while changing the %s image without a fade",
  async (mode) => {
    act(() => {
      viewerSettings.setImageBackground("average");
      viewerSettings.setFillCanvasBackground(true);
    });
    const renderImage = (fileId: number) => (
      <ImageViewer
        fileId={fileId}
        fileUrl={`/image-${fileId}.png`}
        blurhash="LEHV6nWB2yk8pyo0adR*.7kCMdnj"
        onLoad={vi.fn()}
        onError={vi.fn()}
      />
    );
    const { container, rerender } = render(renderImage(42));
    fireEvent.load(screen.getByAltText("File 42"));
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const selector =
      mode === "inline"
        ? "[data-swipe-card]"
        : "[data-viewer-overlay] [data-swipe-card]";
    const card = container.querySelector<HTMLElement>(selector);
    if (!card) throw new Error("Image card did not mount");
    const layer = card.querySelector<HTMLElement>(
      "[data-swipe-card-background]",
    );
    const color = layer?.style.backgroundColor;
    expect(layer).not.toBeNull();
    expect(color).not.toBe("");
    rerender(renderImage(43));
    expect(layer?.style.backgroundColor).toBe(color);
    expect(card.querySelectorAll("[data-swipe-card-background]")).toHaveLength(
      1,
    );
    expect(layer?.style.opacity).toBe("");
    if (mode === "inline") {
      expect(card.querySelector("img")?.classList.contains("relative")).toBe(
        true,
      );
    }
    fireEvent.load(screen.getAllByAltText("File 43")[0]);
    expect(layer?.style.backgroundColor).toBe(color);
    expect(card.querySelector("img")?.className).not.toContain("opacity-0");
    expect(card.querySelector("img")?.className).not.toContain(
      "transition-opacity",
    );
  },
);

function getTransform(content: HTMLElement) {
  const match = content.style.transform.match(
    /translate\(([-\d.e]+)px, ([-\d.e]+)px\) scale\(([-\d.e]+)\)/,
  );
  if (!match)
    throw new Error(`Unexpected transform: ${content.style.transform}`);
  const [, x, y, scale] = match.map(Number);
  return { x, y, scale };
}

function expectCentered(content: HTMLElement) {
  const { x, y, scale } = getTransform(content);
  expect(x).toBeCloseTo((stageSize.width - IMAGE_WIDTH * scale) / 2, 1);
  expect(y).toBeCloseTo((stageSize.height - IMAGE_HEIGHT * scale) / 2, 1);
}

test("double-clicking back to 1x does not clamp a fitting image to the top-left", async () => {
  const { wrapper, content } = await openViewer();
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBe(2);
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  const transform = getTransform(content);
  expect(transform.scale).toBe(1);
  expect(transform.x).toBeCloseTo((STAGE_WIDTH - IMAGE_WIDTH) / 2, 1);
  expect(transform.y).toBeCloseTo((STAGE_HEIGHT - IMAGE_HEIGHT) / 2, 1);
});

test("height-fit reaches both edges after Fit and double-click reset without reserving toolbar space", async () => {
  stageSize.height = 500;
  const { wrapper, content } = await openViewer();
  const image = content.querySelector("img");
  if (!image?.parentElement) throw new Error("Overlay image did not mount");
  expect(image.parentElement.className).not.toMatch(/\bpb-/);
  const expectHeightFit = () => {
    const { scale, y } = getTransform(content);
    expect(IMAGE_HEIGHT * scale).toBeCloseTo(stageSize.height, 1);
    expect(y).toBeCloseTo(0, 1);
    expect(y + IMAGE_HEIGHT * scale).toBeCloseTo(stageSize.height, 1);
  };
  expectHeightFit();
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  fireEvent.keyDown(window, { key: "0" });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expectHeightFit();
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  expectHeightFit();
});

test("reports Fit again when reopening a viewer that was zoomed in", async () => {
  const { wrapper } = await openViewer();
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(
    screen.getByRole("button", { name: "Fit" }).getAttribute("aria-pressed"),
  ).toBe("false");
  fireEvent.keyDown(window, { key: "t" });
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(500));
  const content = document.querySelector<HTMLElement>(
    "[data-viewer-overlay] .react-transform-component",
  );
  if (!content) throw new Error("Reopened viewer did not mount");
  expect(getTransform(content).scale).toBe(1);
  expect(
    screen.getByRole("button", { name: "Fit" }).getAttribute("aria-pressed"),
  ).toBe("true");
});

test.each(["theater", "fullscreen"])(
  "fits the next %s image from metadata before it loads",
  async (mode) => {
    const { container, content, rerender } = await openViewer();
    if (mode === "fullscreen") {
      Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
        configurable: true,
        value: vi.fn().mockResolvedValue(undefined),
      });
      fireEvent.keyDown(window, { key: "f" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const activeContent = container.querySelector<HTMLElement>(
      "[data-viewer-overlay] .react-transform-component",
    );
    if (!activeContent) throw new Error("Overlay image did not mount");
    rerender(
      <ImageViewer
        fileId={43}
        fileUrl="/43.png"
        width={2200}
        height={1540}
        onLoad={vi.fn()}
        onError={vi.fn()}
      />,
    );
    vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
      2200,
    );
    vi.spyOn(
      HTMLImageElement.prototype,
      "naturalHeight",
      "get",
    ).mockReturnValue(1540);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(2200);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
      1540,
    );
    const image = container.querySelector<HTMLImageElement>(
      '[data-viewer-overlay] img[alt="File 43"]',
    );
    if (!image) throw new Error("Navigated image did not mount");
    const scale = Math.min(1, STAGE_WIDTH / 2200, STAGE_HEIGHT / 1540);
    expect(getTransform(activeContent)).toEqual({
      scale,
      x: (STAGE_WIDTH - 2200 * scale) / 2,
      y: (STAGE_HEIGHT - 1540 * scale) / 2,
    });
    fireEvent.load(image);
    expect(getTransform(activeContent)).toEqual({
      scale,
      x: (STAGE_WIDTH - 2200 * scale) / 2,
      y: (STAGE_HEIGHT - 1540 * scale) / 2,
    });
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(getTransform(activeContent).scale).toBe(scale);
    if (mode === "theater") expect(activeContent).toBe(content);
  },
);

test("keeps a new theater image centered after its content size changes", async () => {
  const { container, content, rerender } = await openViewer();
  rerender(
    <ImageViewer
      fileId={43}
      fileUrl="/43.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
    />,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    800,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    500,
  );
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
  const image = container.querySelector<HTMLImageElement>('img[alt="File 43"]');
  if (!image) throw new Error("Navigated image did not mount");
  fireEvent.load(image);
  act(() => {
    for (const callback of resizeCallbacks) callback();
  });
  await act(() => vi.advanceTimersByTimeAsync(500));
  const transform = getTransform(content);
  expect(transform.scale).toBe(1);
  expect(transform.x).toBeCloseTo((STAGE_WIDTH - 800) / 2, 1);
  expect(transform.y).toBeCloseTo((STAGE_HEIGHT - 500) / 2, 1);
});

test("replaces the inline image directly without hiding or fading it during loading", () => {
  const onLoad = vi.fn();
  const onError = vi.fn();
  const { rerender } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={onLoad}
      onError={onError}
    />,
  );
  const firstImage = screen.getByAltText("File 42");
  fireEvent.load(firstImage);
  expect(firstImage.className).not.toContain("opacity-0");
  expect(firstImage.className).not.toContain("transition-opacity");

  rerender(
    <ImageViewer
      fileId={43}
      fileUrl="/next-image.png"
      onLoad={onLoad}
      onError={onError}
    />,
  );
  const nextImage = screen.getByAltText("File 43");
  expect(nextImage).toBe(firstImage);
  expect(nextImage.getAttribute("src")).toBe("/next-image.png");
  expect(nextImage.className).not.toContain("opacity-0");
  expect(nextImage.className).not.toContain("transition-opacity");

  fireEvent.load(nextImage);
  expect(nextImage.className).not.toContain("opacity-0");
  expect(nextImage.className).not.toContain("transition-opacity");
  expect(onLoad).toHaveBeenCalledTimes(2);
});

test.each([
  { width: STAGE_WIDTH, height: STAGE_HEIGHT },
  { width: 900, height: 900 },
  { width: 900, height: 500 },
])(
  "keeps the image centered after rapid wheel bursts in a $width x $height stage",
  async (size) => {
    stageSize = size;
    const { wrapper, content } = await openViewer();

    for (let cycle = 0; cycle < 5; cycle++) {
      fireEvent.wheel(wrapper, {
        deltaY: -2000,
        clientX: 700,
        clientY: 300,
      });
      for (let i = 0; i < 8; i++) {
        fireEvent.wheel(wrapper, {
          deltaY: 1000,
          clientX: 700,
          clientY: 300,
        });
      }
      await act(() => vi.advanceTimersByTimeAsync(400));
      expect(getTransform(content).scale).toBeCloseTo(
        Math.min(1, size.width / IMAGE_WIDTH, size.height / IMAGE_HEIGHT),
        4,
      );
      expectCentered(content);
    }
  },
);

test("centers only the fitting axis while leaving zoomed content pannable", async () => {
  const { wrapper, content } = await openViewer();
  fireEvent.wheel(wrapper, {
    deltaY: -2000,
    clientX: 700,
    clientY: 300,
  });
  await act(() => vi.advanceTimersByTimeAsync(400));
  const zoomed = getTransform(content);

  fireEvent.mouseDown(wrapper, { clientX: 700, clientY: 300, buttons: 1 });
  fireEvent.mouseMove(window, { clientX: 600, clientY: 200, buttons: 1 });
  fireEvent.mouseUp(window);
  await act(() => vi.advanceTimersByTimeAsync(500));
  const panned = getTransform(content);
  expect(panned.scale).toBe(4);
  expect(panned.x).toBeLessThan(zoomed.x);
  expect(panned.y).toBeLessThan(zoomed.y);

  fireEvent.wheel(wrapper, {
    deltaY: 1766.6666666667,
    clientX: 700,
    clientY: 300,
  });
  await act(() => vi.advanceTimersByTimeAsync(400));
  const { x, y, scale } = getTransform(content);
  expect(scale).toBeCloseTo(1.35);
  expect(x).toBeCloseTo((stageSize.width - IMAGE_WIDTH * scale) / 2, 1);
  expect(y).toBeLessThan(0.001);
});

test("the first pinch zoom switches single-finger dragging from navigation to panning", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const { wrapper, content, container } = await openViewer({
    previous: { fileId: 41 },
    next: { fileId: 43 },
    navigate,
  });
  const touch = (clientX: number, identifier: number) => ({
    clientX,
    clientY: 500,
    pageX: clientX,
    pageY: 500,
    identifier,
  });
  fireEvent.touchStart(wrapper, { touches: [touch(600, 1), touch(800, 2)] });
  fireEvent.touchMove(wrapper, { touches: [touch(500, 1), touch(900, 2)] });
  fireEvent.touchEnd(wrapper, {
    touches: [],
    changedTouches: [touch(500, 1), touch(900, 2)],
  });
  await act(() => vi.advanceTimersByTimeAsync(500));
  const zoomed = getTransform(content);
  expect(zoomed.scale).toBeGreaterThan(1);

  fireEvent.touchStart(wrapper, { touches: [touch(800, 1)] });
  fireEvent.touchMove(wrapper, { touches: [touch(950, 1)] });
  expect(container.querySelector("[data-swipe-preview]")).toBeNull();
  fireEvent.touchEnd(wrapper, { touches: [], changedTouches: [touch(950, 1)] });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).not.toHaveBeenCalled();
  expect(getTransform(content).x).toBeGreaterThan(zoomed.x);
  expect(getTransform(content).scale).toBe(zoomed.scale);
});

test("keeps normal mouse clicks but suppresses the click generated by a slide", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={{
        previous: { fileId: 41 },
        next: { fileId: 43 },
        navigate,
      }}
    />,
  );
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  fireEvent.mouseDown(image, {
    clientX: 800,
    clientY: 500,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseUp(window, { clientX: 800, clientY: 500, button: 0 });
  fireEvent.click(image);
  expect(image.classList.contains("max-h-full")).toBe(false);
  fireEvent.click(image);
  expect(image.classList.contains("max-h-full")).toBe(true);

  fireEvent.mouseDown(image, {
    clientX: 800,
    clientY: 500,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 400, clientY: 500, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 400, clientY: 500, button: 0 });
  fireEvent.click(image);
  expect(image.classList.contains("max-h-full")).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
});

test("does not treat a long vertical mouse drag as a click or navigation", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={{ previous: null, next: { fileId: 43 }, navigate }}
    />,
  );
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  fireEvent.mouseDown(image, {
    clientX: 800,
    clientY: 500,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 800, clientY: 600, buttons: 1 });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  fireEvent.mouseUp(window, { clientX: 800, clientY: 600, button: 0 });
  fireEvent.click(image);
  expect(image.classList.contains("max-h-full")).toBe(true);
  expect(navigate).not.toHaveBeenCalled();
});

test.each(["inline", "theater"])(
  "retains the incoming preview until the selected image loads in %s mode",
  async (mode) => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
    );
    const navigate = vi.fn().mockResolvedValue(undefined);
    const props = {
      fileId: 42,
      fileUrl: "/test-image.png",
      onLoad: vi.fn(),
      onError: vi.fn(),
      navigation: {
        previous: { fileId: 41 },
        next: { fileId: 43 },
        navigate,
      },
    };
    const { container, rerender } = render(<ImageViewer {...props} />);
    const firstImage = screen.getByAltText("File 42");
    fireEvent.load(firstImage);
    if (mode === "theater") {
      fireEvent.keyDown(window, { key: "t" });
      await act(() => vi.advanceTimersByTimeAsync(100));
    }
    const dragTarget =
      mode === "inline"
        ? firstImage
        : container.querySelector(
            "[data-viewer-overlay] .react-transform-wrapper",
          );
    if (!dragTarget) throw new Error("Image viewport did not mount");
    fireEvent.mouseDown(dragTarget, {
      clientX: 800,
      clientY: 500,
      button: 0,
      buttons: 1,
    });
    fireEvent.mouseMove(window, { clientX: 400, clientY: 500, buttons: 1 });
    fireEvent.mouseUp(window, { clientX: 400, clientY: 500, button: 0 });
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
    expect(
      container.querySelector('[data-swipe-active-preview="43"]'),
    ).not.toBeNull();

    rerender(<ImageViewer {...props} fileId={43} fileUrl="/next-image.png" />);
    const nextImage = screen.getAllByAltText("File 43")[0];
    expect(nextImage.classList.contains("opacity-0")).toBe(false);
    expect(
      container.querySelector('[data-swipe-active-preview="43"]'),
    ).not.toBeNull();

    fireEvent.load(nextImage);
    expect(container.querySelector("[data-swipe-active-preview]")).toBeNull();
    if (mode === "theater")
      expect(screen.queryByText(/^\d+\.\d{2}×$/)).toBeNull();
    expect(nextImage.classList.contains("opacity-0")).toBe(false);
    expect(nextImage.classList.contains("transition-opacity")).toBe(false);
    expect(props.onLoad).toHaveBeenCalledTimes(2);
  },
);

test("renders one stationary under-card and replaces it when direction reverses", () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={{ previous: { fileId: 41 }, next: { fileId: 43 }, navigate }}
    />,
  );
  const image = screen.getByAltText("File 42");
  fireEvent.load(image);
  fireEvent.mouseDown(image, {
    clientX: 800,
    clientY: 500,
    button: 0,
    buttons: 1,
  });
  fireEvent.mouseMove(window, { clientX: 600, clientY: 450, buttons: 1 });
  expect(container.querySelectorAll("[data-swipe-preview]")).toHaveLength(1);
  expect(screen.queryByText("Next", { exact: true })).toBeNull();
  expect(container.querySelector(".bg-primary\\/15")).toBeNull();
  expect(
    container.querySelector<HTMLElement>("[data-swipe-tint]")?.style
      .backgroundColor,
  ).toBe(
    `color-mix(in oklab, var(--primary) ${MEDIA_SWIPE_TINT_MAX_OPACITY * 100}%, transparent)`,
  );
  const underCard = container.querySelector<HTMLElement>(
    '[data-swipe-preview="43"]',
  );
  expect(underCard).not.toBeNull();
  expect(underCard?.className).toContain("absolute inset-0");
  expect(underCard?.className).not.toMatch(/rounded|shadow|inset-ring/);
  expect(underCard?.querySelector("img")).toBeNull();
  const pose = underCard?.style.transform;
  fireEvent.mouseMove(window, { clientX: 550, clientY: 400, buttons: 1 });
  expect(underCard?.style.transform).toBe(pose);
  fireEvent.mouseMove(window, { clientX: 1000, clientY: 550, buttons: 1 });
  expect(container.querySelectorAll("[data-swipe-preview]")).toHaveLength(1);
  expect(container.querySelector('[data-swipe-preview="43"]')).toBeNull();
  expect(container.querySelector('[data-swipe-preview="41"]')).not.toBeNull();
  expect(navigate).not.toHaveBeenCalled();
  fireEvent.mouseUp(window, { clientX: 1000, clientY: 550, button: 0 });
});

test("keeps overlay controls above the image card", async () => {
  const { container } = await openViewer();
  const controls = container.querySelector(
    '[title="Fit to screen (0)"]',
  )?.parentElement;
  const card = container.querySelector<HTMLElement>(
    "[data-viewer-overlay] [data-swipe-card]",
  );
  if (!controls || !card)
    throw new Error("Overlay controls or card did not mount");
  expect(Number(controls.className.match(/\bz-(\d+)\b/)?.[1])).toBeGreaterThan(
    Number(card.className.match(/\bz-(\d+)\b/)?.[1]),
  );
});

test("keeps the same overlay controls mounted while the next image loads", async () => {
  const { container, rerender } = await openViewer();
  const fit = container.querySelector<HTMLButtonElement>(
    '[title="Fit to screen (0)"]',
  );
  const oneX = container.querySelector<HTMLButtonElement>(
    '[title="Original size (Z)"]',
  );
  const exit = container.querySelector<HTMLButtonElement>(
    '[title="Exit viewer (Esc)"]',
  );
  if (!fit || !oneX || !exit) throw new Error("Overlay controls did not mount");

  rerender(
    <ImageViewer
      fileId={43}
      fileUrl="/next-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
    />,
  );
  expect(container.querySelector('[title="Fit to screen (0)"]')).toBe(fit);
  expect(fit.disabled).toBe(true);
  expect(oneX.disabled).toBe(true);
  expect(exit.disabled).toBe(false);

  fireEvent.load(screen.getAllByAltText("File 43")[0]);
  expect(container.querySelector('[title="Fit to screen (0)"]')).toBe(fit);
  expect(fit.disabled).toBe(false);
  expect(oneX.disabled).toBe(false);
  fireEvent.click(exit);
  expect(container.querySelector("[data-viewer-overlay]")).toBeNull();
});

test("keeps viewer menus stationary while ratings stay on the moving image card in both modes", async () => {
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
    >
      <div data-testid="ratings">Ratings</div>
    </ImageViewer>,
  );
  fireEvent.load(screen.getByAltText("File 42"));
  const inline = container.querySelector("[data-swipe-card]");
  expect(inline?.contains(screen.getByTestId("ratings"))).toBe(true);
  expect(inline?.querySelector('[title="Theater mode (T)"]')).toBeNull();
  const inlineControls = container.querySelector(
    '[data-viewer-controls="inline"]',
  );
  expect(inlineControls?.parentElement).toBe(inline?.parentElement);
  expect(
    inlineControls?.querySelector('[title="Theater mode (T)"]'),
  ).not.toBeNull();
  fireEvent.keyDown(window, { key: "t" });
  await act(() => vi.advanceTimersByTimeAsync(100));
  const overlayCard = container.querySelector(
    "[data-viewer-overlay] [data-swipe-card]",
  );
  expect(overlayCard?.querySelector('[data-testid="ratings"]')).not.toBeNull();
  expect(overlayCard?.querySelector('[title="Fit to screen (0)"]')).toBeNull();
  const overlayControls = container.querySelector(
    '[data-viewer-controls="overlay"]',
  );
  expect(overlayControls?.parentElement).toBe(overlayCard?.parentElement);
  expect(
    overlayControls?.querySelector('[title="Fit to screen (0)"]'),
  ).not.toBeNull();
});

test("accepts the next touch drag before the previous image hand-off finishes", async () => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT),
  );
  const navigate = vi.fn().mockResolvedValue(undefined);
  const renderImage = (fileId: number) => (
    <ImageViewer
      fileId={fileId}
      fileUrl={`/image-${fileId}.png`}
      onLoad={vi.fn()}
      onError={vi.fn()}
      navigation={{
        previous: { fileId: fileId - 1 },
        next: { fileId: fileId + 1 },
        getAdjacent: (id, direction) => ({
          fileId: id + (direction === "previous" ? -1 : 1),
        }),
        navigate,
      }}
    />
  );
  const { container, rerender } = render(renderImage(42));
  const first = screen.getByAltText("File 42");
  fireEvent.load(first);
  const touch = (clientX: number) => ({ clientX, clientY: 500, identifier: 1 });
  fireEvent.touchStart(first, { touches: [touch(800)] });
  fireEvent.touchMove(first, { touches: [touch(400)] });
  fireEvent.touchEnd(first, { touches: [], changedTouches: [touch(400)] });
  const activeCard = container.querySelector(
    "[data-image-swipe] [data-swipe-card]",
  );
  if (!activeCard) throw new Error("Incoming card did not become interactive");
  fireEvent.touchStart(activeCard, { touches: [touch(800)] });
  fireEvent.touchMove(activeCard, { touches: [touch(400)] });
  expect(container.querySelector('[data-swipe-preview="44"]')).not.toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate).toHaveBeenCalledExactlyOnceWith(43);
  rerender(renderImage(43));
  const next = screen.getByAltText("File 43");
  fireEvent.load(next);
  expect(container.querySelector('[data-swipe-preview="44"]')).not.toBeNull();
  fireEvent.touchEnd(next, { touches: [], changedTouches: [touch(400)] });
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(navigate.mock.calls.map(([id]) => id)).toEqual([43, 44]);
});

test("allows panning a zoomed theater image extra space past the bottom edge to clear the floating bar", async () => {
  const { wrapper, content } = await openViewer();
  const fitTransform = getTransform(content);
  expect(fitTransform.y).toBeCloseTo((STAGE_HEIGHT - IMAGE_HEIGHT) / 2, 1);

  // Double-click zooms to 2x (scaledHeight = 1540 > STAGE_HEIGHT = 1001)
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  const zoomed = getTransform(content);
  expect(zoomed.scale).toBeCloseTo(2, 2);
  const expectedMinY = STAGE_HEIGHT - IMAGE_HEIGHT * zoomed.scale - 72;

  // End key scrolls to bottom edge + 72px clearance above the floating controls bar
  fireEvent.keyDown(window, { key: "End" });
  expect(getTransform(content).y).toBeCloseTo(expectedMinY, 0);

  // Home key still scrolls flush to top edge (0)
  fireEvent.keyDown(window, { key: "Home" });
  expect(getTransform(content).y).toBeCloseTo(0, 0);

  // Mouse drag upward also reaches the extra bottom clearance
  fireEvent.mouseDown(wrapper, { clientX: 500, clientY: 900, button: 0 });
  fireEvent.mouseMove(window, { clientX: 500, clientY: -2500, buttons: 1 });
  fireEvent.mouseUp(window, { clientX: 500, clientY: -2500, button: 0 });
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(getTransform(content).y).toBeLessThan(
    STAGE_HEIGHT - IMAGE_HEIGHT * zoomed.scale,
  );
  expect(getTransform(content).y).toBeCloseTo(expectedMinY, 0);

  // Returning to fit re-centers cleanly without extra bottom offset
  fireEvent.click(screen.getByRole("button", { name: "Fit" }));
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).y).toBeCloseTo(fitTransform.y, 0);
});

test("reaches full 72px bottom clearance by 1x even when the image is only slightly taller than the viewport", async () => {
  const slightOverflowHeight = STAGE_HEIGHT + 100;
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    slightOverflowHeight,
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(
    slightOverflowHeight,
  );
  const { content } = await openViewer();

  fireEvent.click(screen.getByRole("button", { name: "1x" }));
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeCloseTo(1, 2);

  fireEvent.keyDown(window, { key: "End" });
  expect(getTransform(content).y).toBeCloseTo(
    STAGE_HEIGHT - slightOverflowHeight - 72,
    0,
  );
});

test("centers cleanly when pressing Fit while a zoomed touch image is gliding with momentum", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  stageSize = { width: 390, height: 844 };
  const { wrapper, content } = await openViewer();
  const fitTransform = getTransform(content);
  expectCentered(content);

  // Zoom in via double-click so the image overflows the phone viewport
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeGreaterThan(fitTransform.scale);

  // Flick diagonally with touch to start velocity momentum panning
  const touch = (clientX: number, clientY: number) => ({
    clientX,
    clientY,
    pageX: clientX,
    pageY: clientY,
    identifier: 1,
  });
  fireEvent.touchStart(wrapper, { touches: [touch(200, 400)] });
  await act(() => vi.advanceTimersByTimeAsync(16));
  fireEvent.touchMove(wrapper, { touches: [touch(120, 260)] });
  await act(() => vi.advanceTimersByTimeAsync(16));
  fireEvent.touchMove(wrapper, { touches: [touch(20, 80)] });
  fireEvent.touchEnd(wrapper, {
    touches: [],
    changedTouches: [touch(20, 80)],
  });

  // Press Fit while the velocity animation is still in flight
  fireEvent.click(screen.getByRole("button", { name: "Fit" }));
  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(getTransform(content).scale).toBeCloseTo(fitTransform.scale, 4);
  expectCentered(content);
});

test("centers cleanly when pressing Fit while a zoomed touch image is actively being dragged", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  stageSize = { width: 390, height: 844 };
  const { wrapper, content } = await openViewer();
  const fitTransform = getTransform(content);
  expectCentered(content);

  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeGreaterThan(fitTransform.scale);

  const touch = (clientX: number, clientY: number) => ({
    clientX,
    clientY,
    pageX: clientX,
    pageY: clientY,
    identifier: 1,
  });
  fireEvent.touchStart(wrapper, { touches: [touch(200, 400)] });
  await act(() => vi.advanceTimersByTimeAsync(16));
  fireEvent.touchMove(wrapper, { touches: [touch(100, 250)] });

  // Press Fit mid-drag, then continue moving and release the dragging finger
  fireEvent.click(screen.getByRole("button", { name: "Fit" }));
  await act(() => vi.advanceTimersByTimeAsync(16));
  fireEvent.touchMove(wrapper, { touches: [touch(40, 120)] });
  fireEvent.touchEnd(wrapper, {
    touches: [],
    changedTouches: [touch(40, 120)],
  });
  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(getTransform(content).scale).toBeCloseTo(fitTransform.scale, 4);
  expectCentered(content);
});

test("centers cleanly when double-tapping to zoom out on a portrait viewport with bottom clearance active", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  stageSize = { width: 390, height: 844 };
  const { wrapper, content } = await openViewer();
  const fitTransform = getTransform(content);
  expectCentered(content);

  // Zoom in far enough that scaledHeight > stageSize.height and overlayMinPositionY is active
  fireEvent.wheel(wrapper, { deltaY: -2000, clientX: 195, clientY: 422 });
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeGreaterThan(1.5);

  // Double-tap / double-click to zoom back out to fit
  fireEvent.doubleClick(wrapper);
  await act(() => vi.advanceTimersByTimeAsync(400));

  expect(getTransform(content).scale).toBeCloseTo(fitTransform.scale, 4);
  expectCentered(content);
});

test("keeps the image vertically centered when zooming out with keyboard '-' across the vertical-fit threshold", async () => {
  stageSize = { width: 390, height: 844 };
  const { wrapper, content } = await openViewer();
  expectCentered(content);

  // Zoom in so scaledHeight > stageSize.height and overlayMinPositionY is active
  fireEvent.wheel(wrapper, { deltaY: -2000, clientX: 195, clientY: 422 });
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeGreaterThan(1.1);

  // Step down with '-' until the image fits vertically (scaledHeight <= 844)
  for (let i = 0; i < 18; i++) {
    fireEvent.keyDown(window, { key: "-" });
    await act(() => vi.advanceTimersByTimeAsync(200));
    if (IMAGE_HEIGHT * getTransform(content).scale <= stageSize.height) break;
  }

  const { y, scale } = getTransform(content);
  expect(IMAGE_HEIGHT * scale).toBeLessThanOrEqual(stageSize.height);
  expect(y).toBeCloseTo((stageSize.height - IMAGE_HEIGHT * scale) / 2, 1);
});

test("keeps the image centered after a fast pinch-out that crosses vertical fit on release", async () => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 390, 844),
  );
  stageSize = { width: 390, height: 844 };
  const { wrapper, content } = await openViewer();
  const fitTransform = getTransform(content);
  expectCentered(content);

  // Zoom in far enough that scaledHeight > stageSize.height and overlayMinPositionY is active
  fireEvent.wheel(wrapper, { deltaY: -2000, clientX: 195, clientY: 422 });
  await act(() => vi.advanceTimersByTimeAsync(400));
  expect(getTransform(content).scale).toBeGreaterThan(1.5);

  const touch = (clientX: number, clientY: number, identifier: number) => ({
    clientX,
    clientY,
    pageX: clientX,
    pageY: clientY,
    identifier,
  });

  // Pinch inward rapidly and release before React commits the new overlayScale
  fireEvent.touchStart(wrapper, {
    touches: [touch(50, 100, 1), touch(340, 740, 2)],
  });
  act(() => {
    const moveEvent = new Event("touchmove", {
      bubbles: true,
      cancelable: true,
    });
    Object.defineProperty(moveEvent, "touches", {
      value: [touch(185, 412, 1), touch(205, 432, 2)],
    });
    const endEvent = new Event("touchend", { bubbles: true, cancelable: true });
    Object.defineProperty(endEvent, "touches", { value: [] });
    Object.defineProperty(endEvent, "changedTouches", {
      value: [touch(185, 412, 1), touch(205, 432, 2)],
    });
    wrapper.dispatchEvent(moveEvent);
    wrapper.dispatchEvent(endEvent);
  });
  await act(() => vi.advanceTimersByTimeAsync(600));

  expect(getTransform(content).scale).toBeCloseTo(fitTransform.scale, 2);
  expectCentered(content);
});
