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
import { getImageDetailCheckpointDimensions } from "@/lib/optimize-image-settings";
import {
  BLURHASH_REVEAL_DELAY_MS,
  BLURHASH_REVEAL_FADE_MS,
} from "@/hooks/use-delayed-blurhash-reveal";
import { ReviewImageViewer } from "./review-image-viewer";
import type * as MotionModule from "motion/react";
import type * as UrlHooks from "@/hooks/use-url-with-api-key";

const { notifyError } = vi.hoisted(() => ({ notifyError: vi.fn() }));
vi.mock("sonner", () => ({ toast: { error: notifyError } }));
vi.mock("motion/react", async (original) => ({
  ...(await original<typeof MotionModule>()),
  animate: (value: MotionModule.MotionValue<number>, target: number) => {
    value.set(target);
    return { stop: vi.fn() };
  },
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useApiEndpoint: () => "http://hydrus.test",
  useApiAccessKey: () => "test-access",
  useApiSessionKey: () => "test-session",
  useAuthWithSessionKey: () => false,
}));
vi.mock("@/integrations/hydrus-api/clients/session-key-client", () => ({
  refreshSessionKey: vi.fn(),
}));
vi.mock("@/hooks/use-url-with-api-key", async (importOriginal) => {
  const actual = await importOriginal<typeof UrlHooks>();
  const source = (url: string) => ({ url, onLoad: vi.fn(), onError: vi.fn() });
  return {
    RenderFormat: { WEBP: 33 },
    useFullFileIdUrl: (id: number) => source(`/original/${id}.png`),
    useImagePreviewUrl: (
      ...args: Parameters<typeof actual.useImagePreviewUrl>
    ) => {
      const preview = actual.useImagePreviewUrl(...args);
      const url = new URL(preview.url);
      const params = url.searchParams;
      return {
        ...preview,
        url:
          url.pathname === "/get_files/render"
            ? `/render/${args[0]}.webp?width=${params.get("width")}&height=${params.get("height")}&quality=${params.get("render_quality")}`
            : `/original/${args[0]}.png`,
      };
    },
    useImageDetailCheckpoints: (
      id: number,
      width: number,
      height: number,
      preview?: { width?: number; height?: number },
    ) =>
      getImageDetailCheckpointDimensions(
        width,
        height,
        preview?.width,
        preview?.height,
      ).map((dimensions) => ({
        ...source(
          `/checkpoint/${id}/${dimensions.key}.webp?width=${dimensions.width}&height=${dimensions.height}&quality=101`,
        ),
        ...dimensions,
      })),
    useRenderFileIdUrl: (
      id: number,
      options: {
        width?: number;
        height?: number;
        renderQuality?: number;
      },
    ) =>
      source(
        `/render/${id}.webp?width=${options.width ?? 0}&height=${options.height ?? 0}&quality=${options.renderQuality}`,
      ),
  };
});

const originals: Array<HTMLImageElement> = [];
const decodes: Array<Promise<void>> = [];
const finishDecodes: Array<() => void> = [];
let actions: ReturnType<typeof useFileViewerSettingsActions>;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  vi.useFakeTimers();
  vi.clearAllMocks();
  originals.length = 0;
  decodes.length = 0;
  finishDecodes.length = 0;
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal("devicePixelRatio", 1);
  vi.spyOn(window.screen, "width", "get").mockReturnValue(1000);
  vi.spyOn(window.screen, "height", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 800, 600),
  );
  vi.spyOn(
    HTMLImageElement.prototype,
    "naturalWidth",
    "get",
  ).mockImplementation(function (this: HTMLImageElement) {
    return (
      Number(new URL(this.src, "http://test").searchParams.get("width")) || 4000
    );
  });
  vi.spyOn(
    HTMLImageElement.prototype,
    "naturalHeight",
    "get",
  ).mockImplementation(function (this: HTMLImageElement) {
    return (
      Number(new URL(this.src, "http://test").searchParams.get("height")) ||
      2000
    );
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "PointerEvent",
    class extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, options: PointerEventInit = {}) {
        super(type, options);
        this.pointerId = options.pointerId ?? 1;
        this.pointerType = options.pointerType ?? "mouse";
      }
    },
  );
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
  actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => {
    actions.reset();
    actions.setInitialPreviewQuality(72);
  });
});

afterEach(async () => {
  cleanup();
  await act(async () => {
    for (const finish of finishDecodes) finish();
    await Promise.allSettled(decodes);
    actions.reset();
    await vi.runOnlyPendingTimersAsync();
  });
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function setup(
  overrides: Partial<Parameters<typeof ReviewImageViewer>[0]> = {},
) {
  const props: Parameters<typeof ReviewImageViewer>[0] = {
    fileId: 42,
    mime: "image/png",
    width: 4000,
    height: 2000,
    size: 100 * 1024 * 1024,
    numFrames: 1,
    blurhash: null,
    isTop: true,
    onLoad: vi.fn(),
    onError: vi.fn(),
    ...overrides,
  };
  const rendered = render(<ReviewImageViewer {...props} />);
  const root = rendered.container.querySelector<HTMLElement>(
    "[data-review-image]",
  );
  const image = rendered.container.querySelector<HTMLImageElement>(
    "[data-review-primary]",
  );
  if (!root || !image) throw new Error("Review image did not mount");
  return { ...rendered, props, root, image };
}

async function tick() {
  await act(() => vi.advanceTimersByTimeAsync(50));
}

async function settleZoom() {
  await act(() => vi.advanceTimersByTimeAsync(200));
}

async function finishOriginal(index = 0) {
  fireEvent.load(originals[index]);
  await act(() => {
    finishDecodes[index]();
    return decodes[index];
  });
  await tick();
}

test("keeps preview controls mounted and inert until the image becomes active", () => {
  const cycleImageBackground = vi.fn();
  const { container, props, rerender } = setup({
    isTop: false,
    background: { imageBackground: "solid", cycleImageBackground },
    quickActions: <button>Quick actions</button>,
  });
  const controls = container.querySelector("[data-review-controls]");
  const quickActions = screen.getByRole("button", { name: "Quick actions" });
  const background = screen.getByRole("button", {
    name: "Cycle background (B)",
  });
  expect(controls?.hasAttribute("inert")).toBe(true);
  expect(controls?.className).toContain("inert:opacity-50");
  expect(controls?.contains(quickActions)).toBe(true);
  expect(controls?.contains(background)).toBe(true);
  expect(
    controls?.contains(
      screen.getByRole("button", { name: "Theater mode (T)" }),
    ),
  ).toBe(true);

  rerender(<ReviewImageViewer {...props} isTop />);
  expect(container.querySelector("[data-review-controls]")).toBe(controls);
  expect(controls?.hasAttribute("inert")).toBe(false);
  expect(screen.getByRole("button", { name: "Quick actions" })).toBe(
    quickActions,
  );
  fireEvent.click(background);
  expect(cycleImageBackground).toHaveBeenCalledOnce();

  rerender(<ReviewImageViewer {...props} isTop={false} isExiting />);
  expect(container.querySelector("[data-review-controls]")).toBe(controls);
  expect(controls?.hasAttribute("inert")).toBe(true);
});

test("delays then shows a fitted fading blurhash and optimized preview without requesting a thumbnail or original", async () => {
  const { root, image } = setup({ blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj" });
  await tick();
  expect(image.getAttribute("src")).toContain("/render/42.webp");
  expect(image.getAttribute("src")).toContain(
    "width=1000&height=500&quality=72",
  );
  expect(image.className).not.toMatch(/opacity-0|invisible/);
  expect(image.className).toContain("z-10");
  expect(root.querySelector("[data-review-blurhash]")).toBeNull();
  expect(root.querySelectorAll("img")).toHaveLength(1);
  expect(root.querySelectorAll("canvas")).toHaveLength(0);

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
  const blurhash = root.querySelector<HTMLCanvasElement>(
    "[data-review-blurhash]",
  );
  expect(root.querySelectorAll("canvas")).toHaveLength(1);
  expect(blurhash?.width).toBe(32);
  expect(blurhash?.height).toBe(32);
  expect(blurhash?.classList.contains("object-fill")).toBe(true);
  expect(
    blurhash?.classList.contains("motion-safe:animate-blurhash-reveal-pulse"),
  ).toBe(true);
  expect(blurhash?.style.getPropertyValue("--blurhash-reveal-duration")).toBe(
    `${BLURHASH_REVEAL_FADE_MS}ms`,
  );
  expect(image.className).not.toContain("animate-blurhash-pulse");
  expect(blurhash?.parentElement?.className).not.toContain(
    "animate-blurhash-pulse",
  );
  expect(blurhash?.parentElement?.className).toContain("z-0");
  expect(blurhash?.parentElement?.style.width).toBe(image.style.width);
  expect(blurhash?.parentElement?.style.height).toBe(image.style.height);
  expect(image.style.width).toBe("800px");
  expect(image.style.height).toBe("400px");
  fireEvent.load(image);
  await tick();
  expect(root.querySelector("[data-review-blurhash]")).toBeNull();
  expect(root.querySelector("[data-review-placeholder]")).toBeNull();
  act(() => vi.advanceTimersByTime(60_000));
  expect(originals).toHaveLength(0);
  expect(screen.queryByTitle("Toggle original/optimized (O)")).toBeNull();
});

test.each([true, false])(
  "retains the fitted blurhash through slow decoding and shows it immediately on load errors (top=%s)",
  async (isTop) => {
    const { root, image } = setup({
      isTop,
      width: 2000,
      height: 4000,
      blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
    });
    let finish: (() => void) | undefined;
    const decoded = new Promise<void>((resolve) => {
      finish = resolve;
    });
    Object.defineProperty(image, "decode", { value: () => decoded });
    fireEvent.load(image);
    expect(root.querySelector("[data-review-blurhash]")).toBeNull();
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    const blurhash = root.querySelector("[data-review-blurhash]");
    expect(blurhash).not.toBeNull();
    expect(root.querySelectorAll("canvas")).toHaveLength(1);
    expect(root.querySelectorAll("img")).toHaveLength(1);
    expect(image.classList.contains("invisible")).toBe(false);
    expect(image.classList.contains("z-10")).toBe(true);
    expect(blurhash?.parentElement?.classList.contains("z-0")).toBe(true);
    await act(() => {
      finish?.();
      return decoded;
    });
    expect(root.querySelector("[data-review-blurhash]")).toBeNull();
    expect(root.querySelector("[data-review-placeholder]")).toBeNull();

    act(() => actions.setInitialPreviewQuality(80));
    expect(
      root
        .querySelector("[data-review-placeholder]")
        ?.classList.contains("z-0"),
    ).toBe(true);
    expect(root.querySelector("[data-review-blurhash]")).toBeNull();
    expect(image.classList.contains("invisible")).toBe(false);
    fireEvent.error(image);
    expect(screen.getByText("Preview unavailable")).not.toBeNull();
    expect(root.querySelector("[data-review-blurhash]")).not.toBeNull();
    expect(
      root.querySelector("[data-review-blurhash]")?.className,
    ).not.toContain("animate-blurhash");
  },
);

test("keeps a plain fitted background when Review blurhash is missing", () => {
  const { root } = setup({ blurhash: null });
  expect(root.querySelector("[data-review-placeholder]")).not.toBeNull();
  expect(root.querySelector("canvas")).toBeNull();
  expect(root.querySelectorAll("img")).toHaveLength(1);
});

test("skips the blurhash for a fast prefetched Review image decode and reveals it only if decoding stalls", async () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  const { root, image } = setup({ blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj" });
  let finish: (() => void) | undefined;
  const decoded = new Promise<void>((resolve) => {
    finish = resolve;
  });
  Object.defineProperty(image, "decode", { value: () => decoded });
  expect(
    root.querySelector("[data-review-placeholder]")?.classList.contains("z-0"),
  ).toBe(true);
  fireEvent.load(image);
  await tick();
  expect(root.querySelector("[data-review-blurhash]")).toBeNull();
  expect(image.classList.contains("invisible")).toBe(false);
  expect(image.classList.contains("z-10")).toBe(true);

  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
  expect(root.querySelector("[data-review-blurhash]")).not.toBeNull();
  await act(() => {
    finish?.();
    return decoded;
  });
  expect(root.querySelector("[data-review-placeholder]")).toBeNull();
});

test("isolates image layers beneath sibling status, rating, and decision overlays", () => {
  const { root } = setup();
  expect(root.classList.contains("isolate")).toBe(true);
});

test.each([true, false])(
  "maps Review preview quality 100 to lossless without changing lower settings (top=%s)",
  async (isTop) => {
    const { image } = setup({ isTop });
    await tick();
    expect(image.getAttribute("src")).toContain("quality=72");
    act(() => actions.setInitialPreviewQuality(100));
    expect(image.getAttribute("src")).toContain("quality=101");
    act(() => actions.setInitialPreviewQuality(99));
    expect(image.getAttribute("src")).toContain("quality=99");
    expect(originals).toHaveLength(0);
  },
);

test("keeps full-size project rendering independent of initial preview quality", async () => {
  const { image } = setup({
    mime: "application/x-krita",
    width: 800,
    height: 600,
  });
  await tick();
  act(() => actions.setInitialPreviewQuality(100));
  expect(image.getAttribute("src")).toContain(
    "width=800&height=600&quality=95",
  );
  act(() => actions.setInitialPreviewQuality(72));
  expect(image.getAttribute("src")).toContain("quality=95");
});

test("waits for a wheel burst to settle and requests only its final checkpoint", async () => {
  const { root, image } = setup({ width: 15000, height: 14335, size: 1 });
  fireEvent.load(image);
  await tick();
  const fittedWidth = parseFloat(image.style.width);
  fireEvent.wheel(root, { deltaY: -1500, clientX: 400, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(parseFloat(image.style.width)).toBeGreaterThan(fittedWidth);
  expect(originals).toHaveLength(0);
  fireEvent.wheel(root, { deltaY: -600, clientX: 400, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(100));
  expect(originals).toHaveLength(0);
  fireEvent.wheel(root, { deltaY: 300, clientX: 400, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(149));
  expect(originals).toHaveLength(0);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(originals).toHaveLength(1);
  expect(originals[0].getAttribute("src")).toContain(
    "/checkpoint/42/bitmap-64.webp",
  );
});

test("returning to Fit before the quiet period ends does not load detail", async () => {
  const { root, image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(root, { deltaY: -800, clientX: 400, clientY: 300 });
  await act(() => vi.advanceTimersByTimeAsync(50));
  fireEvent.wheel(root, { deltaY: 2000, clientX: 400, clientY: 300 });
  await settleZoom();
  expect(root.dataset.panMode).toBeUndefined();
  expect(originals).toHaveLength(0);
});

test("demoting a card clears its queued zoom request", async () => {
  const { props, root, image, rerender } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(root, { deltaY: -800, clientX: 400, clientY: 300 });
  rerender(<ReviewImageViewer {...props} isTop={false} />);
  await settleZoom();
  expect(originals).toHaveLength(0);
});

test("keeps the original Toggle controls with translucent backgrounds and standard interaction styling", () => {
  const { root } = setup();
  const toolbar = root.querySelector("[data-review-controls]");
  expect(toolbar).not.toBeNull();
  expect(toolbar?.classList.contains("bg-card/60")).toBe(false);
  expect(toolbar?.classList.contains("p-1")).toBe(false);
  expect(toolbar?.classList.contains("border")).toBe(false);
  expect(toolbar?.classList.contains("shadow-lg")).toBe(false);
  expect(toolbar?.classList.contains("pointer-hover:opacity-0")).toBe(false);
  for (const name of ["Cycle background (B)", "Theater mode (T)"]) {
    const button = screen.getByRole("button", { name });
    expect(button.parentElement).toBe(toolbar);
    expect(button.classList.contains("border-input")).toBe(false);
    expect(button.classList.contains("bg-card")).toBe(false);
    expect(button.classList.contains("bg-card/60")).toBe(true);
    expect(button.getAttribute("data-slot")).toBe("toggle");
    expect(button.getAttribute("aria-pressed")).not.toBeNull();
    expect(button.classList.contains("hover:bg-muted")).toBe(true);
    expect(button.classList.contains("aria-pressed:bg-muted")).toBe(true);
  }
});

test("keeps quick actions in stationary image controls when the card becomes inactive", () => {
  const { props, rerender } = setup({
    quickActions: <button>Quick actions</button>,
  });
  const button = screen.getByRole("button", { name: "Quick actions" });
  expect(button.parentElement?.hasAttribute("data-review-controls")).toBe(true);
  expect(button.closest("[data-review-content]")).toBeNull();
  rerender(<ReviewImageViewer {...props} isTop={false} />);
  expect(screen.getByRole("button", { name: "Quick actions" })).toBe(button);
  expect(button.parentElement?.hasAttribute("inert")).toBe(true);
});

test.each(["context-menu-content", "sheet-content"])(
  "leaves image shortcuts inactive while %s is open",
  async (slot) => {
    const cycleImageBackground = vi.fn();
    const { image } = setup({
      background: { imageBackground: "solid", cycleImageBackground },
    });
    fireEvent.load(image);
    await tick();
    const overlay = document.createElement("div");
    overlay.setAttribute("data-slot", slot);
    overlay.setAttribute("data-open", "");
    document.body.append(overlay);
    try {
      fireEvent.keyDown(window, { key: "b" });
      fireEvent.keyDown(window, { key: "o" });
      expect(cycleImageBackground).not.toHaveBeenCalled();
      expect(originals).toHaveLength(0);
    } finally {
      overlay.remove();
    }
    fireEvent.keyDown(window, { key: "b" });
    expect(cycleImageBackground).toHaveBeenCalledOnce();
  },
);

test("uses the deck's shared background mode and cycle action", () => {
  act(() => actions.setFillCanvasBackground(true));
  const cycleImageBackground = vi.fn();
  const { root, image, props, rerender } = setup({
    background: { imageBackground: "checkerboard", cycleImageBackground },
  });
  fireEvent.load(image);
  expect(root.className).toContain("bg-(image:--checkerboard-bg)");
  fireEvent.keyDown(window, { key: "b" });
  expect(cycleImageBackground).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Cycle background (B)" }));
  expect(cycleImageBackground).toHaveBeenCalledTimes(2);
  rerender(
    <ReviewImageViewer
      {...props}
      background={{ imageBackground: "solid", cycleImageBackground }}
    />,
  );
  expect(root.classList.contains("bg-background")).toBe(true);
  expect(root.classList.contains("bg-muted")).toBe(false);
});

test("keeps the full image background and controls outside media growth, including cold previews", () => {
  act(() => actions.setFillCanvasBackground(true));
  let contentNode: HTMLDivElement | null = null;
  const { root, image } = setup({
    blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
    contentRef: (node) => {
      contentNode = node;
    },
  });
  expect(contentNode).not.toBeNull();
  expect(image.closest("[data-review-content]")).toBe(contentNode);
  const placeholder = root.querySelector("[data-review-placeholder]");
  expect(placeholder?.closest("[data-review-content]")).toBe(contentNode);
  expect(root.style.backgroundColor).not.toBe("");
  const background = root.style.backgroundColor;
  expect(
    screen
      .getByRole("button", { name: "Cycle background (B)" })
      .closest("[data-review-content]"),
  ).toBeNull();
  fireEvent.load(image);
  expect(root.style.backgroundColor).toBe(background);
});

test.each([false, true])(
  "retiring a zoomed card preserves geometry and cancels detail work (loaded=%s)",
  async (isLoaded) => {
    const { props, root, image, rerender, container } = setup({
      blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
    });
    if (isLoaded) fireEvent.load(image);
    await tick();
    fireEvent.wheel(root, { deltaY: -1600, clientX: 600, clientY: 200 });
    await tick();
    const geometry = () => ({
      width: image.style.width,
      height: image.style.height,
      transform: image.style.transform,
    });
    const before = geometry();
    const placeholder = container.querySelector<HTMLElement>(
      "[data-review-placeholder]",
    );
    const placeholderBefore = placeholder && {
      width: placeholder.style.width,
      height: placeholder.style.height,
      transform: placeholder.style.transform,
    };
    expect(parseFloat(image.style.width)).toBeGreaterThan(800);
    rerender(<ReviewImageViewer {...props} isTop={false} isExiting />);
    await tick();
    expect(container.querySelector("[data-review-primary]")).toBe(image);
    expect(geometry()).toEqual(before);
    if (placeholderBefore) {
      const currentPlaceholder = container.querySelector<HTMLElement>(
        "[data-review-placeholder]",
      );
      expect(currentPlaceholder).toBe(placeholder);
      expect({
        width: currentPlaceholder?.style.width,
        height: currentPlaceholder?.style.height,
        transform: currentPlaceholder?.style.transform,
      }).toEqual(placeholderBefore);
    }
    fireEvent.wheel(root, { deltaY: -800, clientX: 200, clientY: 250 });
    fireEvent.keyDown(window, { key: "o" });
    await settleZoom();
    expect(geometry()).toEqual(before);
    expect(originals).toHaveLength(0);
    expect(
      screen
        .getByRole("button", { name: "Cycle background (B)" })
        .closest("[data-review-controls]")
        ?.hasAttribute("inert"),
    ).toBe(true);
  },
);

test("O starts the original immediately even during an unsettled wheel burst", async () => {
  const { root, image } = setup({ width: 15000, height: 14335 });
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(root, { deltaY: -100, clientX: 400, clientY: 300 });
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(1);
  expect(originals[0].getAttribute("src")).toBe("/original/42.png");
  await finishOriginal();
  expect(image.getAttribute("src")).toBe("/original/42.png");
  await settleZoom();
  expect(originals).toHaveLength(1);
});

test("uses bounded lossless detail before the original without changing zoom or pan", async () => {
  const { root, image } = setup({ width: 15000, height: 14335, size: 1 });
  fireEvent.load(image);
  await tick();
  expect(image.getAttribute("src")).toContain("/render/");
  expect(originals).toHaveLength(0);
  fireEvent.wheel(root, { deltaY: -1500, clientX: 200, clientY: 250 });
  await settleZoom();
  expect(originals[0].getAttribute("src")).toContain(
    "/checkpoint/42/bitmap-32.webp",
  );
  expect(originals[0].getAttribute("src")).toContain("quality=101");
  const dimensions = new URL(originals[0].src).searchParams;
  expect(
    Number(dimensions.get("width")) * Number(dimensions.get("height")) * 4,
  ).toBeLessThanOrEqual(32 * 1024 * 1024);
  const pose = () => ({
    width: image.style.width,
    height: image.style.height,
    transform: image.style.transform,
  });
  const before = pose();
  await finishOriginal();
  fireEvent.load(image);
  expect(image.getAttribute("src")).toContain("/checkpoint/");
  expect(pose()).toEqual(before);
  fireEvent.wheel(root, { deltaY: -600, clientX: 200, clientY: 250 });
  await settleZoom();
  expect(originals[1].getAttribute("src")).toContain(
    "/checkpoint/42/bitmap-128.webp",
  );
  const zoomed = pose();
  await finishOriginal(1);
  fireEvent.load(image);
  expect(image.getAttribute("src")).toContain("/checkpoint/");
  expect(pose()).toEqual(zoomed);
  fireEvent.keyDown(window, { key: "o" });
  expect(originals[2].getAttribute("src")).toBe("/original/42.png");
  await finishOriginal(2);
  fireEvent.load(image);
  expect(image.getAttribute("src")).toBe("/original/42.png");
  expect(pose()).toEqual(zoomed);
});

test("O bypasses the intermediate even for a massive bitmap", async () => {
  const { image } = setup({ width: 15000, height: 14335 });
  fireEvent.load(image);
  await tick();
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(1);
  expect(originals[0].getAttribute("src")).toBe("/original/42.png");
});

test("automatically upgrades a zoomed top card without changing original-coordinate sizing or anchored pan", async () => {
  const { root, image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(root, { deltaY: -800, clientX: 200, clientY: 250 });
  await settleZoom();
  expect(originals).toHaveLength(1);
  expect(image.getAttribute("src")).toContain("/render/");
  const before = {
    width: image.style.width,
    height: image.style.height,
    transform: image.style.transform,
  };
  expect(parseFloat(before.width)).toBeGreaterThan(1000);
  expect(before.transform).not.toBe("none");
  await finishOriginal();
  fireEvent.load(image);
  await tick();
  expect(image.getAttribute("src")).toBe("/original/42.png");
  expect({
    width: image.style.width,
    height: image.style.height,
    transform: image.style.transform,
  }).toEqual(before);
});

test.each(["wheel", "pinch", "double-click"])(
  "requests the original for any %s zoom even within the preview pixel budget",
  async (input) => {
    vi.spyOn(window.screen, "width", "get").mockReturnValue(2000);
    vi.spyOn(window.screen, "height", "get").mockReturnValue(1200);
    const { root, image } = setup();
    fireEvent.load(image);
    await tick();
    expect(originals).toHaveLength(0);

    if (input === "wheel") {
      fireEvent.wheel(image, {
        deltaY: -1,
        clientX: 400,
        clientY: 300,
      });
    } else if (input === "pinch") {
      fireEvent.pointerDown(root, {
        pointerType: "touch",
        pointerId: 1,
        clientX: 300,
        clientY: 250,
      });
      fireEvent.pointerDown(root, {
        pointerType: "touch",
        pointerId: 2,
        clientX: 500,
        clientY: 250,
      });
      fireEvent.pointerMove(root, {
        pointerType: "touch",
        pointerId: 1,
        clientX: 290,
        clientY: 250,
      });
    } else {
      fireEvent.pointerDown(root, {
        pointerType: "mouse",
        pointerId: 1,
        clientX: 400,
        clientY: 300,
      });
      fireEvent.pointerUp(root, {
        pointerType: "mouse",
        pointerId: 1,
        clientX: 400,
        clientY: 300,
      });
      fireEvent.pointerDown(root, {
        pointerType: "mouse",
        pointerId: 1,
        clientX: 400,
        clientY: 300,
      });
      fireEvent.pointerUp(root, {
        pointerType: "mouse",
        pointerId: 1,
        clientX: 400,
        clientY: 300,
      });
    }
    await settleZoom();

    expect(parseFloat(image.style.width)).toBeLessThanOrEqual(2000);
    expect(parseFloat(image.style.height)).toBeLessThanOrEqual(1000);
    expect(originals).toHaveLength(1);
    expect(image.getAttribute("src")).toContain("/render/");
  },
);

test.each([
  { width: 15000, height: 7500, deltaY: -100 },
  { width: 15000, height: 7500, deltaY: -1 },
  { width: 5000, height: 7680, deltaY: -100 },
  { width: 5000, height: 7680, deltaY: -1 },
])("zooms immediately on the first wheel step for %o", async (metadata) => {
  const { deltaY, ...dimensions } = metadata;
  const { root, image } = setup(dimensions);
  fireEvent.load(image);
  await tick();
  const before = {
    width: parseFloat(image.style.width),
    height: parseFloat(image.style.height),
  };

  expect(
    fireEvent.wheel(image, {
      deltaY,
      clientX: 400,
      clientY: 300,
      cancelable: true,
    }),
  ).toBe(false);
  await tick();

  const factor = Math.pow(1.1, -deltaY * 0.01);
  expect(parseFloat(image.style.width)).toBeCloseTo(before.width * factor, 5);
  expect(parseFloat(image.style.height)).toBeCloseTo(before.height * factor, 5);
  expect(root.dataset.panMode).toBe("true");
  expect(image.classList.contains("max-w-none!")).toBe(true);
  expect(image.classList.contains("max-h-none!")).toBe(true);
  expect(image.classList.contains("object-contain")).toBe(false);
});

test("does not repeatedly retry a failed original during continued zoom", async () => {
  const { image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(image, { deltaY: -1, clientX: 400, clientY: 300 });
  await settleZoom();
  expect(originals).toHaveLength(1);
  fireEvent.error(originals[0]);
  fireEvent.wheel(image, { deltaY: -1, clientX: 400, clientY: 300 });
  await settleZoom();
  expect(originals).toHaveLength(1);
  expect(image.getAttribute("src")).toContain("/render/");
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(2);
});

test("does not snap a large image back to fit while still noticeably zoomed in", async () => {
  const { root, image } = setup({ width: 15000, height: 7500 });
  fireEvent.load(image);
  await tick();
  fireEvent.wheel(image, { deltaY: -200, clientX: 400, clientY: 300 });
  await tick();
  fireEvent.wheel(image, { deltaY: 50, clientX: 400, clientY: 300 });
  await tick();

  expect(parseFloat(image.style.width)).toBeCloseTo(
    800 * Math.pow(1.1, 1.5),
    5,
  );
  expect(root.dataset.panMode).toBe("true");
  fireEvent.wheel(image, { deltaY: 145, clientX: 400, clientY: 300 });
  await tick();
  expect(image.style.width).toBe("800px");
  expect(root.dataset.panMode).toBeUndefined();
});

test("keeps O upgrade-only and shows only transient original loading feedback", async () => {
  const { root, image } = setup();
  fireEvent.load(image);
  await tick();
  expect(
    screen.queryByRole("button", { name: "Load original image (O)" }),
  ).toBeNull();
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  fireEvent.keyDown(window, { key: "o" });
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(1);
  expect(screen.queryByRole("status")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(199));
  expect(screen.queryByRole("status")).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(
    screen.getAllByRole("status", { name: "Loading image detail" }),
  ).toHaveLength(1);
  const loading = screen.getByRole("status", {
    name: "Loading image detail",
  });
  expect(loading.parentElement).toBe(root);
  expect(loading.classList.contains("absolute")).toBe(true);
  expect(loading.classList.contains("pointer-events-none")).toBe(true);
  expect(loading.classList.contains("inset-0")).toBe(true);
  expect(loading.classList.contains("ring-6")).toBe(true);
  expect(loading.classList.contains("ring-inset")).toBe(true);
  expect(loading.children).toHaveLength(0);
  expect(loading.getAttribute("aria-valuenow")).toBeNull();
  await finishOriginal();
  fireEvent.load(image);
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(1);
  expect(image.getAttribute("src")).toBe("/original/42.png");
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Original image loaded" }),
  ).toBeNull();
});

test("does not request originals for background cards and cancels unfinished upgrades on demotion", async () => {
  const { props, root, image, rerender } = setup({ isTop: false });
  await tick();
  fireEvent.keyDown(window, { key: "o" });
  fireEvent.wheel(root, { deltaY: -1000, clientX: 200, clientY: 250 });
  await tick();
  expect(originals).toHaveLength(0);
  expect(
    screen.queryByRole("button", { name: "Load original image (O)" }),
  ).toBeNull();
  rerender(<ReviewImageViewer {...props} isTop={true} />);
  await tick();
  fireEvent.keyDown(window, { key: "o" });
  expect(originals[0].fetchPriority).toBe("high");
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(
    screen.getByRole("status", { name: "Loading image detail" }),
  ).not.toBeNull();
  fireEvent.load(originals[0]);
  rerender(<ReviewImageViewer {...props} isTop={false} />);
  expect(originals[0].getAttribute("src")).toBeNull();
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  await act(() => {
    finishDecodes[0]();
    return decodes[0];
  });
  expect(image.getAttribute("src")).toContain("/render/");
  rerender(<ReviewImageViewer {...props} isTop={true} />);
  await tick();
  expect(originals).toHaveLength(1);
});

test("loads original detail for a touch pinch", async () => {
  const { root, image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.pointerDown(root, {
    pointerType: "touch",
    pointerId: 1,
    clientX: 300,
    clientY: 250,
  });
  fireEvent.pointerDown(root, {
    pointerType: "touch",
    pointerId: 2,
    clientX: 500,
    clientY: 250,
  });
  fireEvent.pointerMove(root, {
    pointerType: "touch",
    pointerId: 1,
    clientX: 100,
    clientY: 250,
  });
  await settleZoom();
  expect(originals).toHaveLength(1);
});

test("retains original quality when double-clicking back to fit", async () => {
  const { root, image } = setup();
  fireEvent.load(image);
  await tick();
  const doubleClick = () => {
    fireEvent.pointerDown(root, {
      pointerType: "mouse",
      pointerId: 1,
      clientX: 400,
      clientY: 300,
    });
    fireEvent.pointerUp(root, {
      pointerType: "mouse",
      pointerId: 1,
      clientX: 400,
      clientY: 300,
    });
    fireEvent.pointerDown(root, {
      pointerType: "mouse",
      pointerId: 1,
      clientX: 400,
      clientY: 300,
    });
    fireEvent.pointerUp(root, {
      pointerType: "mouse",
      pointerId: 1,
      clientX: 400,
      clientY: 300,
    });
  };
  doubleClick();
  await tick();
  expect(originals).toHaveLength(1);
  await finishOriginal();
  fireEvent.load(image);
  doubleClick();
  await tick();
  expect(image.getAttribute("src")).toBe("/original/42.png");
  expect(image.style.width).toBe("800px");
  expect(originals).toHaveLength(1);
});

test.each([
  {
    width: 800,
    height: 600,
    size: 1024 * 1024,
    numFrames: 1,
    mime: "image/png",
  },
  { size: 100 * 1024 * 1024, numFrames: 2, mime: "image/png" },
  { size: 100 * 1024 * 1024, numFrames: 10, mime: "image/gif" },
])(
  "keeps ordinary original loading for small or animated media %o",
  async (overrides) => {
    const { image } = setup(overrides);
    await tick();
    expect(image.getAttribute("src")).toBe("/original/42.png");
    expect(
      screen.queryByRole("button", { name: "Load original image (O)" }),
    ).toBeNull();
    expect(originals).toHaveLength(0);
  },
);

test("uses the same viewer quality and resize preference in Review", async () => {
  const { image } = setup();
  await tick();
  act(() => actions.setInitialPreviewQuality(80));
  expect(image.getAttribute("src")).toContain("quality=80");
  act(() => actions.setResizeInitialImage(false));
  expect(image.getAttribute("src")).toBe("/original/42.png");
  act(() => actions.setResizeInitialImage(true));
  expect(image.getAttribute("src")).toContain("/render/");
});

test("keeps an optimized card usable after an original fails and allows O to retry", async () => {
  const { props, image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.keyDown(window, { key: "o" });
  fireEvent.error(originals[0]);
  expect(props.onError).not.toHaveBeenCalled();
  expect(image.getAttribute("src")).toContain("/render/");
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(2);
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(
    screen.getByRole("status", { name: "Loading image detail" }),
  ).not.toBeNull();
  await finishOriginal(1);
  expect(image.getAttribute("src")).toBe("/original/42.png");
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
});

test("keeps fast Review detail upgrades quiet without delaying their image requests", async () => {
  const { image } = setup();
  fireEvent.load(image);
  await tick();
  fireEvent.keyDown(window, { key: "o" });
  expect(originals).toHaveLength(1);
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
  await finishOriginal();
  expect(image.getAttribute("src")).toBe("/original/42.png");
  await act(() => vi.advanceTimersByTimeAsync(200));
  expect(
    screen.queryByRole("status", { name: "Loading image detail" }),
  ).toBeNull();
});

test("does not zoom or block propagation on a touchpad double-tap-and-hold drag", async () => {
  const parentPointerDown = vi.fn();
  const { root, image } = setup();
  root.parentElement?.addEventListener("pointerdown", parentPointerDown);
  fireEvent.load(image);
  await tick();

  // First tap
  fireEvent.pointerDown(root, {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 400,
    clientY: 300,
  });
  fireEvent.pointerUp(root, {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 400,
    clientY: 300,
  });

  // Second press + drag (double-tap-and-hold on DeX / laptop touchpad)
  fireEvent.pointerDown(root, {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 400,
    clientY: 300,
  });
  fireEvent.pointerMove(root, {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 450,
    clientY: 300,
  });
  fireEvent.pointerUp(root, {
    pointerType: "mouse",
    pointerId: 1,
    clientX: 450,
    clientY: 300,
  });

  await settleZoom();
  expect(parentPointerDown).toHaveBeenCalledTimes(2);
  expect(root.dataset.panMode).toBeUndefined();
  expect(originals).toHaveLength(0);
});
