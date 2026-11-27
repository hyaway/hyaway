// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  waitFor,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { useMotionValue } from "motion/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import {
  BLURHASH_REVEAL_DELAY_MS,
  BLURHASH_REVEAL_FADE_MS,
} from "@/hooks/use-delayed-blurhash-reveal";
import { ImageSwipePreview } from "./image-swipe-preview";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

const { queryMetadata, sources } = vi.hoisted(() => ({
  sources: {
    full: "/file.png",
    rendered: "/render.webp",
    thumbnail: "/thumbnail.png",
  },
  queryMetadata: vi.fn<
    (fileId: number) => {
      data: FileMetadata | undefined;
      isError: boolean;
    }
  >(() => ({ data: undefined, isError: false })),
}));

vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: queryMetadata,
}));

vi.mock("@/components/file-detail/ratings-overlay", () => ({
  RatingsOverlay: () => null,
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useImagePreviewUrl: (_fileId: number, file: FileMetadata | undefined) => ({
    url: file?.mime === "application/x-krita" ? sources.rendered : sources.full,
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
  RenderFormat: { WEBP: 33 },
  useFullFileIdUrl: () => ({
    url: sources.full,
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
  useRenderFileIdUrl: () => ({
    url: sources.rendered,
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
  useThumbnailUrl: () => ({
    url: sources.thumbnail,
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
}));

const metadata: FileMetadata = {
  file_id: 42,
  mime: "video/mp4",
  width: 640,
  height: 360,
  thumbnail_width: 200,
  thumbnail_height: 112,
  duration: 1000,
  ext: "mp4",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "video",
  has_audio: true,
  hash: "test-hash",
  num_frames: 30,
  num_words: null,
  size: 1000,
  blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
};

let queryClient: QueryClient;

function usePreviewMetadata(fileId: number) {
  return useQuery<FileMetadata>({
    queryKey: ["getSingleFileMetadata", fileId],
    queryFn: () => {
      throw new Error("Preview tests must populate the metadata cache");
    },
    enabled: false,
  });
}

function Preview({
  file = metadata,
  background = "average",
  fill = true,
  imageSizing,
  videoSizing,
  includeMetadata = true,
  kind,
}: {
  file?: FileMetadata;
  background?: ImageBackground;
  fill?: boolean;
  imageSizing?: "fit" | "expanded";
  videoSizing?: "natural" | "fill";
  includeMetadata?: boolean;
  kind?: "neighbor" | "active";
}) {
  const scale = useMotionValue(0.95);
  return (
    <QueryClientProvider client={queryClient}>
      <ImageSwipePreview
        target={{
          fileId: file.file_id,
          metadata: includeMetadata ? file : undefined,
        }}
        scale={scale}
        imageBackground={background}
        fillCanvasBackground={fill}
        imageSizing={imageSizing}
        videoSizing={videoSizing}
        kind={kind}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  sources.full = "/file.png";
  sources.rendered = "/render.webp";
  sources.thumbnail = "/thumbnail.png";
  queryClient = new QueryClient();
  queryMetadata.mockReset();
  queryMetadata.mockImplementation(usePreviewMetadata);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  queryClient.clear();
  const { result, unmount } = renderHook(useFileViewerSettingsActions);
  act(() => result.current.reset());
  unmount();
});

test("promotes a neighbor image when it becomes the active preview", () => {
  const file = { ...metadata, mime: "image/png" };
  const { container, rerender } = render(<Preview file={file} />);
  const image = container.querySelector("img");
  expect(image).not.toBeNull();
  expect(image?.getAttribute("fetchpriority")).toBe("low");

  rerender(<Preview file={file} kind="active" />);
  expect(container.querySelector("img")).toBe(image);
  expect(image?.getAttribute("fetchpriority")).toBe("high");
});

test.each([
  { kind: "neighbor", mime: "image/png", source: "/file.png" },
  { kind: "active", mime: "image/png", source: "/file.png" },
  { kind: "neighbor", mime: "application/x-krita", source: "/render.webp" },
  { kind: "active", mime: "application/x-krita", source: "/render.webp" },
] as const)(
  "delays then keeps a fading blurhash in the fitted $kind $mime box until full-image decoding completes",
  async ({ kind, mime, source }) => {
    vi.useFakeTimers();
    let finishDecode: (() => void) | undefined;
    const decoded = new Promise<void>((resolve) => {
      finishDecode = resolve;
    });
    Object.defineProperty(HTMLImageElement.prototype, "decode", {
      configurable: true,
      value: vi.fn(() => decoded),
    });
    try {
      const { container } = render(
        <Preview file={{ ...metadata, mime }} fill={false} kind={kind} />,
      );
      const image = container.querySelector<HTMLImageElement>("img");
      if (!image)
        throw new Error("Progressive preview did not mount its image");
      expect(image.getAttribute("src")).toBe(source);
      expect(container.querySelectorAll("img")).toHaveLength(1);
      expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
      const placeholder = container.querySelector<HTMLElement>(
        "[data-swipe-placeholder]",
      );
      expect(placeholder?.style.width).toBe(image.style.width);
      expect(placeholder?.style.height).toBe(image.style.height);
      expect(placeholder?.style.backgroundColor).toBe(
        getAverageColorFromBlurhash(metadata.blurhash ?? undefined),
      );
      expect(image.style.backgroundColor).toBe("");
      expect(image.classList.contains("z-10")).toBe(true);
      expect(placeholder?.classList.contains("z-0")).toBe(true);

      act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
      const blurhash = container.querySelector<HTMLCanvasElement>(
        "[data-swipe-blurhash]",
      );
      if (!blurhash)
        throw new Error("Progressive preview did not reveal its blurhash");
      expect(blurhash.width).toBe(32);
      expect(blurhash.height).toBe(32);
      expect(blurhash.classList.contains("object-fill")).toBe(true);
      expect(
        blurhash.classList.contains(
          "motion-safe:animate-blurhash-reveal-pulse",
        ),
      ).toBe(true);
      expect(
        blurhash.style.getPropertyValue("--blurhash-reveal-duration"),
      ).toBe(`${BLURHASH_REVEAL_FADE_MS}ms`);
      expect(image.className).not.toContain("animate-blurhash-pulse");
      expect(placeholder?.className).not.toContain("animate-blurhash-pulse");
      expect(blurhash.parentElement).toBe(placeholder);
      fireEvent.load(image);
      expect(container.querySelector("[data-swipe-blurhash]")).toBe(blurhash);
      expect(image.classList.contains("invisible")).toBe(false);
      await act(() => {
        finishDecode?.();
        return decoded;
      });
      expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
      expect(image.classList.contains("invisible")).toBe(false);
      expect(image.className).not.toMatch(/transition-opacity|opacity-0/);
    } finally {
      Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
    }
  },
);

test("skips blurhash rendering when a full image finishes decoding before the reveal delay", async () => {
  vi.useFakeTimers();
  let finishDecode: (() => void) | undefined;
  const decoded = new Promise<void>((resolve) => {
    finishDecode = resolve;
  });
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: vi.fn(() => decoded),
  });
  try {
    const { container } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} kind="active" />,
    );
    const image = container.querySelector<HTMLImageElement>("img");
    if (!image) throw new Error("Full image did not mount");
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS - 30));
    expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
    fireEvent.load(image);
    await act(() => {
      finishDecode?.();
      return decoded;
    });
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
    expect(container.querySelector("[data-swipe-placeholder]")).toBeNull();
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("preserves mid-fade blurhash progress when handing off from neighbor preview to active preview", () => {
  vi.useFakeTimers();
  const file = { ...metadata, mime: "image/png" };
  const { container, rerender } = render(
    <Preview key="neighbor" file={file} kind="neighbor" />,
  );
  act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS + 120));
  expect(container.querySelector("[data-swipe-blurhash]")).not.toBeNull();

  // Separate unmount + mount in the same commit, matching MediaSwipeUnderCard -> MediaSwipeContent
  rerender(<Preview key="active" file={file} kind="active" />);
  const handedOff = container.querySelector<HTMLCanvasElement>(
    "[data-swipe-blurhash]",
  );
  expect(handedOff).not.toBeNull();
  expect(
    handedOff?.classList.contains("motion-safe:animate-blurhash-reveal-pulse"),
  ).toBe(true);
  expect(handedOff?.style.getPropertyValue("--blurhash-reveal-delay")).toBe(
    "-120ms",
  );
  expect(handedOff?.style.getPropertyValue("--blurhash-pulse-delay")).toBe(
    "-120ms",
  );
});

test.each(["neighbor", "active"] as const)(
  "uses expanded geometry for the cold $kind image and its blurhash",
  (kind) => {
    vi.useFakeTimers();
    const { container } = render(
      <Preview
        file={{ ...metadata, mime: "image/png", width: 1140, height: 1734 }}
        imageSizing="expanded"
        fill={false}
        kind={kind}
      />,
    );
    const preview = container.querySelector(
      kind === "neighbor"
        ? "[data-swipe-preview]"
        : "[data-swipe-active-preview]",
    );
    const image = preview?.querySelector("img");
    const placeholder = preview?.querySelector<HTMLElement>(
      "[data-swipe-placeholder]",
    );
    if (!preview || !image || !placeholder)
      throw new Error("Cold expanded preview did not mount");
    expect(image.style.width).toBe("min(1140px, 100%)");
    expect(image.style.height).toBe("auto");
    expect(image.style.aspectRatio).toBe("1140 / 1734");
    expect(image.classList.contains("max-h-full")).toBe(false);
    expect(preview.classList.contains("@container-size")).toBe(false);
    expect(preview.classList.contains("min-h-(--viewer-height)")).toBe(true);
    expect(placeholder.style.width).toBe(image.style.width);
    expect(placeholder.style.height).toBe(image.style.height);
    expect(placeholder.style.aspectRatio).toBe(image.style.aspectRatio);
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    expect(placeholder.querySelector("[data-swipe-blurhash]")).not.toBeNull();
  },
);

test("retains the blurhash and surfaces an error when the full preview fails", () => {
  const { container, getByText } = render(
    <Preview file={{ ...metadata, mime: "image/png" }} />,
  );
  const image = container.querySelector("img");
  if (!image) throw new Error("Full preview did not mount");
  fireEvent.error(image);
  expect(getByText("Preview unavailable")).toBeTruthy();
  expect(getByText("Preview unavailable").classList.contains("z-20")).toBe(
    true,
  );
  expect(container.querySelector("[data-swipe-blurhash]")).not.toBeNull();
  expect(
    container.querySelector("[data-swipe-blurhash]")?.className,
  ).not.toContain("animate-blurhash-pulse");
});

test("removes the blurhash after a cached full image is ready", async () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    640,
  );
  const decode = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: decode,
  });
  try {
    const { container } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} />,
    );
    await waitFor(() =>
      expect(container.querySelector("[data-swipe-blurhash]")).toBeNull(),
    );
    expect(
      container.querySelector("img")?.classList.contains("invisible"),
    ).toBe(false);
    expect(decode).toHaveBeenCalledTimes(1);
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("keeps the blurhash below cached full pixels when a new decode call stays pending past the reveal delay", async () => {
  vi.useFakeTimers();
  let finishDecode: (() => void) | undefined;
  const decoded = new Promise<void>((resolve) => {
    finishDecode = resolve;
  });
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    640,
  );
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () => decoded,
  });
  try {
    const { container } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} />,
    );
    const image = container.querySelector("img");
    expect(image?.classList.contains("invisible")).toBe(false);
    expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    expect(container.querySelector("[data-swipe-blurhash]")).not.toBeNull();
    expect(
      container
        .querySelector("[data-swipe-placeholder]")
        ?.classList.contains("z-0"),
    ).toBe(true);
    expect(image?.classList.contains("z-10")).toBe(true);
  } finally {
    await act(() => {
      finishDecode?.();
      return decoded;
    });
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("renders inbox and trash state icons on the preview card underneath", () => {
  const { getByRole } = render(
    <Preview
      file={{
        ...metadata,
        mime: "image/png",
        is_inbox: true,
        is_trashed: true,
      }}
    />,
  );
  expect(getByRole("img", { name: "In inbox", hidden: true })).toBeTruthy();
  expect(getByRole("img", { name: "Trashed", hidden: true })).toBeTruthy();
});

test("restores the blurhash error fallback if a cached image fails to decode", async () => {
  vi.spyOn(HTMLImageElement.prototype, "complete", "get").mockReturnValue(true);
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    640,
  );
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () =>
      Promise.reject(new DOMException("Decode failed", "EncodingError")),
  });
  try {
    const { container, getByText } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} />,
    );
    await waitFor(() => expect(getByText("Preview unavailable")).toBeTruthy());
    expect(container.querySelector("[data-swipe-blurhash]")).not.toBeNull();
    expect(getByText("Preview unavailable").classList.contains("z-20")).toBe(
      true,
    );
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("ignores a previous source's decode completion after the preview changes", async () => {
  vi.useFakeTimers();
  const finishDecodes: Array<() => void> = [];
  const decoded: Array<Promise<void>> = [];
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () => {
      const promise = new Promise<void>((resolve) =>
        finishDecodes.push(resolve),
      );
      decoded.push(promise);
      return promise;
    },
  });
  try {
    const { container, rerender } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} />,
    );
    const previous = container.querySelector("img");
    if (!previous) throw new Error("Previous image did not mount");
    fireEvent.load(previous);
    sources.full = "/next-file.png";
    rerender(
      <Preview file={{ ...metadata, file_id: 43, mime: "image/png" }} />,
    );
    const current = container.querySelector("img");
    if (!current) throw new Error("Next image did not mount");
    expect(current).not.toBe(previous);
    await act(() => {
      finishDecodes[0]();
      return decoded[0];
    });
    expect(current.classList.contains("invisible")).toBe(false);
    expect(container.querySelector("[data-swipe-placeholder]")).not.toBeNull();
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    expect(
      container.querySelector("canvas[data-swipe-blurhash]"),
    ).not.toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
    fireEvent.load(current);
    await act(() => {
      finishDecodes[1]();
      return decoded[1];
    });
    expect(current.classList.contains("invisible")).toBe(false);
    expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("keeps the blurhash and reports a full-image decode failure", async () => {
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: () =>
      Promise.reject(new DOMException("Image decode failed", "EncodingError")),
  });
  try {
    const { container, getByText } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} />,
    );
    const image = container.querySelector("img");
    if (!image) throw new Error("Full image did not mount");
    fireEvent.load(image);
    await waitFor(() => expect(getByText("Preview unavailable")).toBeTruthy());
    expect(container.querySelector("[data-swipe-blurhash]")).not.toBeNull();
  } finally {
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  }
});

test("uses the fitted background without requesting a thumbnail when blurhash is missing", () => {
  const { container, queryByText } = render(
    <Preview
      file={{ ...metadata, mime: "image/png", blurhash: undefined }}
      fill={false}
      background="solid"
    />,
  );
  const image = container.querySelector("img");
  if (!image) throw new Error("Image preview missing");
  expect(container.querySelectorAll("img")).toHaveLength(1);
  expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
  expect(
    container
      .querySelector<HTMLElement>("[data-swipe-placeholder]")
      ?.classList.contains("bg-background"),
  ).toBe(true);
  fireEvent.load(image);
  expect(image.classList.contains("invisible")).toBe(false);
  expect(queryByText("Preview unavailable")).toBeNull();
});

test.each(["average", "checkerboard"] as const)(
  "keeps the %s image-only background behind the blurhash until the full source decodes",
  (background) => {
    const { container } = render(
      <Preview
        file={{ ...metadata, mime: "image/png" }}
        background={background}
        fill={false}
      />,
    );
    const image = container.querySelector("img");
    const placeholder = container.querySelector<HTMLElement>(
      "[data-swipe-placeholder]",
    );
    if (!image || !placeholder)
      throw new Error("Progressive image box did not mount");
    expect(image.style.backgroundColor).toBe("");
    expect(image.className).not.toContain("checkerboard");
    if (background === "average")
      expect(placeholder.style.backgroundColor).toBe(
        getAverageColorFromBlurhash(metadata.blurhash ?? undefined),
      );
    else expect(placeholder.className).toContain("checkerboard");
    fireEvent.load(image);
    expect(container.querySelector("[data-swipe-placeholder]")).toBeNull();
    if (background === "average")
      expect(image.style.backgroundColor).toBe(
        getAverageColorFromBlurhash(metadata.blurhash ?? undefined),
      );
    else expect(image.className).toContain("checkerboard");
  },
);

test("reserves audio controls and their background without mounting a player in swipe previews", () => {
  const { container } = render(
    <Preview file={{ ...metadata, mime: "audio/mpeg" }} />,
  );
  expect(container.querySelectorAll("img")).toHaveLength(1);
  expect(container.querySelector("[data-swipe-blurhash]")).toBeNull();
  const placeholder = container.querySelector(
    "[data-audio-controls-placeholder]",
  );
  expect(placeholder).not.toBeNull();
  expect(placeholder?.closest("[inert]")).not.toBeNull();
  expect(container.querySelector("audio")).toBeNull();
  expect(container.querySelectorAll("button")).toHaveLength(0);
});

test("fits the neighboring video's dimmed blurhash without a thumbnail", () => {
  const { container } = render(<Preview kind="neighbor" />);
  const canvas = container.querySelector("canvas[data-video-blurhash]");
  expect(container.querySelector("img, video")).toBeNull();
  expect(canvas?.getAttribute("width")).toBe("32");
  expect(canvas?.getAttribute("height")).toBe("32");
  expect(canvas?.classList.contains("object-fill")).toBe(true);
  expect(canvas?.classList.contains("size-full")).toBe(true);
  expect(canvas?.classList.contains("opacity-50")).toBe(true);
  expect(
    canvas?.parentElement?.parentElement?.classList.contains("inset-0"),
  ).toBe(true);
  expect(canvas?.classList.contains("motion-safe:animate-blurhash-pulse")).toBe(
    true,
  );
  expect(container.querySelector('[data-swipe-preview="42"]')).not.toBeNull();
  const frame = container.querySelector<HTMLElement>(
    "[data-video-blurhash-frame]",
  );
  expect(frame?.style.width).toBe(
    `min(640px, 100cqw, ${(640 / 360) * 100}cqh)`,
  );
  expect(frame?.style.height).toBe("min(360px, 100cqh, 56.25cqw)");
});

test.each(["neighbor", "active"] as const)(
  "uses retained fill sizing instead of the saved default for the %s video preview",
  (kind) => {
    const { result } = renderHook(useFileViewerSettingsActions);
    act(() => result.current.setVideoStartExpanded(true));
    const { container, rerender } = render(<Preview kind={kind} />);
    const frame = container.querySelector<HTMLElement>(
      "[data-video-blurhash-frame]",
    );
    expect(frame?.style.width).toBe(`min(100cqw, ${(640 / 360) * 100}cqh)`);
    expect(frame?.style.height).toBe("min(100cqh, 56.25cqw)");
    rerender(<Preview kind={kind} videoSizing="natural" />);
    expect(frame?.style.width).toBe(
      `min(640px, 100cqw, ${(640 / 360) * 100}cqh)`,
    );
    rerender(<Preview kind={kind} videoSizing="fill" />);
    expect(frame?.style.width).toBe(`min(100cqw, ${(640 / 360) * 100}cqh)`);
  },
);

test("keeps the same dimmed blurhash when a video becomes the active loading preview", () => {
  const { container, rerender } = render(<Preview kind="neighbor" />);
  const canvas = container.querySelector("[data-video-blurhash]");
  expect(canvas).not.toBeNull();
  rerender(<Preview kind="active" />);
  expect(container.querySelector("img, video")).toBeNull();
  expect(container.querySelector("[data-video-blurhash]")).toBe(canvas);
  expect(canvas?.classList.contains("opacity-50")).toBe(true);
  expect(
    container
      .querySelector('[data-swipe-active-preview="42"]')
      ?.classList.contains("bg-black"),
  ).toBe(true);
  expect(
    container
      .querySelector("[data-video-placeholder]")
      ?.classList.contains("bg-black"),
  ).toBe(true);
});

test("leaves video previews black when the blurhash is missing", () => {
  const { container } = render(
    <Preview file={{ ...metadata, blurhash: null }} />,
  );
  expect(container.querySelector("canvas, img, video")).toBeNull();
  expect(
    container
      .querySelector("[data-video-placeholder]")
      ?.classList.contains("bg-black"),
  ).toBe(true);
});

test("avoids thumbnail requests while target metadata is loading", () => {
  const { container } = render(<Preview includeMetadata={false} />);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("canvas")).toBeNull();
});

test.each([
  { kind: "neighbor", mime: "image/png", source: "/file.png" },
  { kind: "active", mime: "image/png", source: "/file.png" },
  { kind: "neighbor", mime: "image/gif", source: "/file.png" },
  { kind: "active", mime: "image/gif", source: "/file.png" },
  { kind: "neighbor", mime: "application/x-krita", source: "/render.webp" },
  { kind: "active", mime: "application/x-krita", source: "/render.webp" },
] as const)(
  "reserves metadata dimensions for a cold $kind $mime preview before load",
  ({ kind, mime, source }) => {
    const { container } = render(
      <Preview
        file={{ ...metadata, mime, width: 800, height: 1200 }}
        background="average"
        fill={false}
        kind={kind}
      />,
    );
    const image = container.querySelector("img");
    if (!image) throw new Error("Preview image did not mount");
    expect(image.getAttribute("src")).toBe(source);
    expect(image.naturalWidth).toBe(0);
    expect(image.getAttribute("width")).toBe("800");
    expect(image.getAttribute("height")).toBe("1200");
    expect(image.style.width).toBe(
      `min(800px, 100cqw, ${(800 / 1200) * 100}cqh)`,
    );
    expect(image.style.height).toBe("min(1200px, 100cqh, 150cqw)");
    expect(image.parentElement?.classList.contains("@container-size")).toBe(
      true,
    );
    expect(
      container.querySelector<HTMLElement>("[data-swipe-placeholder]")?.style
        .backgroundColor,
    ).toBe(getAverageColorFromBlurhash(metadata.blurhash ?? undefined));
    fireEvent.load(image);
    expect(image.getAttribute("width")).toBe("800");
    expect(image.getAttribute("height")).toBe("1200");
  },
);

test("keeps intrinsic image sizing when metadata dimensions are unavailable", () => {
  const { container } = render(
    <Preview file={{ ...metadata, mime: "image/png", width: 0, height: 0 }} />,
  );
  const image = container.querySelector("img");
  expect(image?.hasAttribute("width")).toBe(false);
  expect(image?.hasAttribute("height")).toBe(false);
  expect(image?.style.width).toBe("");
  expect(image?.style.height).toBe("");
});

test.each([
  { mime: "image/png", source: "/file.png" },
  { mime: "application/x-krita", source: "/render.webp" },
])(
  "resolves a $mime preview after a buffered swipe captured a target without metadata",
  async ({ mime, source }) => {
    vi.useFakeTimers();
    const { container } = render(<Preview includeMetadata={false} />);
    expect(container.querySelector("img")).toBeNull();
    await act(async () => {
      queryClient.setQueryData(["getSingleFileMetadata", metadata.file_id], {
        ...metadata,
        mime,
      });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(container.querySelector("img")?.getAttribute("src")).toBe(source);
    expect(container.querySelector("canvas[data-swipe-blurhash]")).toBeNull();
    act(() => vi.advanceTimersByTime(BLURHASH_REVEAL_DELAY_MS));
    expect(
      container.querySelector("canvas[data-swipe-blurhash]"),
    ).not.toBeNull();
    expect(container.querySelectorAll("img")).toHaveLength(1);
    expect(queryMetadata).toHaveBeenCalledWith(metadata.file_id);
    expect(container.querySelector("img")?.getAttribute("width")).toBe("640");
    expect(container.querySelector("img")?.getAttribute("height")).toBe("360");
    expect(
      container.querySelector<HTMLElement>("[data-swipe-card-background]")
        ?.style.backgroundColor,
    ).toBe(getAverageColorFromBlurhash(metadata.blurhash ?? undefined));
  },
);

test("reports unavailable preview metadata rather than leaving a placeholder as the final preview", () => {
  queryMetadata.mockReturnValue({ data: undefined, isError: true });
  const { getByText } = render(<Preview includeMetadata={false} />);
  expect(getByText("Preview unavailable")).toBeTruthy();
});

test.each([
  { background: "average", fill: true },
  { background: "average", fill: false },
  { background: "checkerboard", fill: true },
  { background: "checkerboard", fill: false },
] as const)(
  "uses black for video previews with $background and fill=$fill",
  ({ background, fill }) => {
    const { container } = render(
      <Preview background={background} fill={fill} />,
    );
    const preview = container.querySelector<HTMLElement>(
      "[data-swipe-preview]",
    );
    expect(preview?.classList.contains("bg-black")).toBe(true);
    expect(preview?.className).not.toContain("checkerboard");
    expect(preview?.style.backgroundColor).toBe("");
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-video-blurhash]")).not.toBeNull();
    expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
  },
);

test.each([
  { mime: "image/png", fill: true },
  { mime: "image/png", fill: false },
  { mime: "audio/mpeg", fill: true },
  { mime: "audio/mpeg", fill: false },
])(
  "scales the entire $mime card and preserves background placement, fill=$fill",
  ({ mime, fill }) => {
    const { container } = render(
      <Preview file={{ ...metadata, mime }} fill={fill} />,
    );
    const preview = container.querySelector<HTMLElement>(
      '[data-swipe-preview="42"]',
    );
    const image = container.querySelector("img");
    const color = getAverageColorFromBlurhash(metadata.blurhash ?? undefined);
    const canvasBackground =
      mime === "image/png"
        ? preview?.querySelector<HTMLElement>("[data-swipe-card-background]")
        : preview;
    expect(canvasBackground).not.toBeNull();
    expect(preview?.className).toContain("absolute inset-0");
    expect(preview?.className).not.toMatch(/rounded|shadow|inset-ring/);
    expect(preview?.style.transform).toBe("scale(0.95)");
    expect(image?.style.transform).toBe("");
    expect(image?.style.top).toBe("");
    expect(preview?.parentElement).toBe(container);
    expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
    expect(canvasBackground?.style.backgroundColor).toBe(fill ? color : "");
    if (mime === "image/png") {
      expect(canvasBackground?.style.opacity).toBe("");
      expect(preview?.style.backgroundColor).toBe("");
      expect(preview?.style.opacity).toBe("");
      expect(image?.style.opacity).toBe("");
    }
    const imageBackground =
      mime === "image/png"
        ? preview?.querySelector<HTMLElement>("[data-swipe-placeholder]")
        : image;
    expect(imageBackground?.style.backgroundColor).toBe(fill ? "" : color);
    expect(image?.style.width).toBe(
      mime === "image/png" ? `min(640px, 100cqw, ${(640 / 360) * 100}cqh)` : "",
    );
    expect(image?.style.height).toBe(
      mime === "image/png" ? "min(360px, 100cqh, 56.25cqw)" : "",
    );
  },
);

test.each([
  { background: "checkerboard", fill: true },
  { background: "checkerboard", fill: false },
  { background: "solid", fill: true },
  { background: "solid", fill: false },
] as const)(
  "preserves $background background placement on the full-size canvas with fill=$fill",
  ({ background, fill }) => {
    const { container } = render(
      <Preview
        file={{ ...metadata, mime: "image/png" }}
        background={background}
        fill={fill}
      />,
    );
    const preview = container.querySelector<HTMLElement>(
      "[data-swipe-preview]",
    );
    const image = container.querySelector("img");
    const layer = preview?.querySelector<HTMLElement>(
      "[data-swipe-card-background]",
    );
    expect(layer?.classList.contains("bg-background")).toBe(true);
    expect(layer?.style.opacity).toBe("");
    expect(layer?.className.includes("checkerboard")).toBe(
      background === "checkerboard" && fill,
    );
    expect(
      preview
        ?.querySelector("[data-swipe-placeholder]")
        ?.className.includes("checkerboard"),
    ).toBe(background === "checkerboard" && !fill);
    expect(image?.className.includes("checkerboard")).toBe(false);
    expect(preview?.style.backgroundColor).toBe("");
    expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
  },
);

test("updates the canvas background when the underlying target changes and falls back without a color", () => {
  const first = { ...metadata, mime: "image/png" };
  const { container, rerender } = render(<Preview file={first} />);
  const firstColor = container.querySelector<HTMLElement>(
    "[data-swipe-card-background]",
  )?.style.backgroundColor;
  const next = {
    ...first,
    file_id: 43,
    blurhash: "LKO2?U%2Tw=w]~RBVZRi};RPxuwH",
  };
  rerender(<Preview file={next} />);
  const preview = container.querySelector<HTMLElement>(
    '[data-swipe-preview="43"]',
  );
  const layer = preview?.querySelector<HTMLElement>(
    "[data-swipe-card-background]",
  );
  expect(layer?.style.backgroundColor).toBe(
    getAverageColorFromBlurhash(next.blurhash),
  );
  expect(layer?.style.backgroundColor).not.toBe(firstColor);
  rerender(<Preview file={{ ...next, blurhash: null }} />);
  expect(layer?.classList.contains("bg-background")).toBe(true);
  expect(layer?.style.backgroundColor).toBe("");
  expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
});

test("leaves video previews black when dimensions are missing", () => {
  const { container } = render(
    <Preview file={{ ...metadata, width: 0, height: 0 }} />,
  );
  expect(container.querySelector("[data-video-blurhash]")).toBeNull();
  expect(
    container
      .querySelector("[data-video-placeholder]")
      ?.classList.contains("bg-black"),
  ).toBe(true);
});

test.each(["video/mp4", "audio/mpeg"])(
  "uses the destination frame for a %s preview beneath an expanded image",
  (mime) => {
    const { container } = render(
      <Preview file={{ ...metadata, mime }} imageSizing="expanded" />,
    );
    const preview = container.querySelector("[data-swipe-preview]");
    expect(preview?.classList.contains("inset-0")).toBe(false);
    expect(preview?.classList.contains("top-0")).toBe(true);
    expect(preview?.classList.contains("h-(--viewer-height)")).toBe(true);
  },
);

test("preserves image background and sizing behavior", () => {
  const { container } = render(
    <Preview file={{ ...metadata, mime: "image/png" }} />,
  );
  const preview = container.querySelector<HTMLElement>("[data-swipe-preview]");
  const image = container.querySelector("img");
  expect(preview?.classList.contains("bg-black")).toBe(false);
  expect(
    preview?.querySelector<HTMLElement>("[data-swipe-card-background]")?.style
      .backgroundColor,
  ).not.toBe("");
  expect(image?.getAttribute("src")).toBe("/file.png");
  expect(image?.style.width).toBe(
    `min(640px, 100cqw, ${(640 / 360) * 100}cqh)`,
  );
  expect(image?.style.height).toBe("min(360px, 100cqh, 56.25cqw)");
});

test.each([true, false])(
  "uses the default audio background rather than checkerboard with fill=%s",
  (fill) => {
    const { container } = render(
      <Preview
        file={{ ...metadata, mime: "audio/mpeg" }}
        background="checkerboard"
        fill={fill}
      />,
    );
    const preview = container.querySelector("[data-swipe-preview]");
    const image = container.querySelector("img");
    expect(preview?.className).not.toContain("checkerboard");
    expect(image?.className).not.toContain("checkerboard");
    expect(image?.getAttribute("src")).toBe("/thumbnail.png");
    expect(image?.hasAttribute("width")).toBe(false);
    expect(image?.hasAttribute("height")).toBe(false);
  },
);

test("preserves checkerboard backgrounds for image previews", () => {
  const { container } = render(
    <Preview
      file={{ ...metadata, mime: "image/png" }}
      background="checkerboard"
    />,
  );
  expect(
    container.querySelector("[data-swipe-card-background]")?.className,
  ).toContain("checkerboard");
});

test("renders active image previews without a separate stationary backdrop", () => {
  const { container } = render(
    <Preview file={{ ...metadata, mime: "image/png" }} kind="active" />,
  );
  const preview = container.querySelector<HTMLElement>(
    "[data-swipe-active-preview]",
  );
  expect(preview?.parentElement).toBe(container);
  expect(container.querySelector("[data-swipe-backdrop]")).toBeNull();
  expect(
    preview?.querySelectorAll("[data-swipe-card-background]"),
  ).toHaveLength(1);
  expect(
    preview?.querySelector<HTMLElement>("[data-swipe-card-background]")?.style
      .opacity,
  ).toBe("");
});

test.each(["active", "neighbor"] as const)(
  "keeps the %s preview background opaque",
  (kind) => {
    const { container } = render(
      <Preview file={{ ...metadata, mime: "image/png" }} kind={kind} />,
    );
    const layer = container.querySelector<HTMLElement>(
      "[data-swipe-card-background]",
    );
    expect(layer).not.toBeNull();
    expect(layer?.style.opacity).toBe("");
    expect(layer?.className).not.toMatch(/opacity-/);
  },
);

test("renders the deleted file card without requesting media when previewing a permanently deleted file", () => {
  const { container, getByText } = render(
    <Preview
      file={{
        ...metadata,
        mime: "image/png",
        is_deleted: true,
        is_trashed: false,
      }}
    />,
  );
  expect(container.querySelector("[data-deleted-file-card]")).not.toBeNull();
  expect(
    getByText("This file has been deleted and is no longer available."),
  ).toBeTruthy();
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector("canvas")).not.toBeNull();
});

test("still previews trashed files as normal media rather than permanently deleted cards", () => {
  const { container } = render(
    <Preview
      file={{
        ...metadata,
        mime: "image/png",
        is_deleted: true,
        is_trashed: true,
      }}
    />,
  );
  expect(container.querySelector("[data-deleted-file-card]")).toBeNull();
  expect(container.querySelector("img")?.getAttribute("src")).toBe("/file.png");
});
