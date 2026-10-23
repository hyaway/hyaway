// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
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
import { ImageSwipePreview } from "./image-swipe-preview";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";

const { queryMetadata } = vi.hoisted(() => ({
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
  RenderFormat: { WEBP: 33 },
  useFullFileIdUrl: () => ({
    url: "/file.png",
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
  useRenderFileIdUrl: () => ({
    url: "/render.webp",
    onLoad: vi.fn(),
    onError: vi.fn(),
  }),
  useThumbnailUrl: () => ({
    url: "/thumbnail.png",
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
  videoSizing,
  includeMetadata = true,
}: {
  file?: FileMetadata;
  background?: ImageBackground;
  fill?: boolean;
  videoSizing?: "natural" | "fill";
  includeMetadata?: boolean;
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
        videoSizing={videoSizing}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  queryClient = new QueryClient();
  queryMetadata.mockReset();
  queryMetadata.mockImplementation(usePreviewMetadata);
});

afterEach(() => {
  cleanup();
  queryClient.clear();
  const { result, unmount } = renderHook(useFileViewerSettingsActions);
  act(() => result.current.reset());
  unmount();
});

test("fits an interim thumbnail to the canvas while target metadata is loading", () => {
  const { container } = render(<Preview includeMetadata={false} />);
  const image = container.querySelector("img");
  expect(image?.getAttribute("src")).toBe("/thumbnail.png");
  expect(image?.style.width).toBe("100%");
  expect(image?.style.height).toBe("100%");
  expect(image?.className).toContain("object-contain");
});

test.each([
  { mime: "image/png", source: "/file.png" },
  { mime: "application/x-krita", source: "/render.webp" },
])(
  "resolves a $mime preview after a buffered swipe captured a target without metadata",
  async ({ mime, source }) => {
    const { container } = render(<Preview includeMetadata={false} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "/thumbnail.png",
    );
    act(() => {
      queryClient.setQueryData(["getSingleFileMetadata", metadata.file_id], {
        ...metadata,
        mime,
      });
    });
    await waitFor(() =>
      expect(container.querySelector("img")?.getAttribute("src")).toBe(source),
    );
    expect(queryMetadata).toHaveBeenCalledWith(metadata.file_id);
    expect(
      container.querySelector<HTMLElement>("[data-swipe-preview]")?.style
        .backgroundColor,
    ).toBe(getAverageColorFromBlurhash(metadata.blurhash ?? undefined));
  },
);

test("reports unavailable preview metadata rather than leaving a thumbnail as the final preview", () => {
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
    const image = container.querySelector("img");
    expect(preview?.classList.contains("bg-black")).toBe(true);
    expect(preview?.className).not.toContain("checkerboard");
    expect(preview?.style.backgroundColor).toBe("");
    expect(image?.className).not.toContain("checkerboard");
    expect(image?.style.backgroundColor).toBe("");
    expect(
      container.querySelector<HTMLElement>("[data-swipe-backdrop]")?.style
        .backgroundColor,
    ).toBe("");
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
    expect(preview?.className).toContain("absolute inset-0");
    expect(preview?.className).not.toMatch(/rounded|shadow|inset-ring/);
    expect(preview?.style.transform).toBe("scale(0.95)");
    expect(image?.style.transform).toBe("");
    expect(image?.style.top).toBe("");
    const backdrop = container.querySelector<HTMLElement>(
      '[data-swipe-backdrop="42"]',
    );
    expect(preview?.parentElement).toBe(backdrop);
    expect(backdrop?.className).toContain("absolute inset-0");
    expect(backdrop?.style.transform).toBe("");
    expect(backdrop?.style.backgroundColor).toBe(
      `color-mix(in oklab, var(--background) 90%, ${color} 10%)`,
    );
    expect(preview?.style.backgroundColor).toBe(fill ? color : "");
    expect(image?.style.backgroundColor).toBe(fill ? "" : color);
    expect(image?.style.width).toBe("");
    expect(image?.style.height).toBe("");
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
    expect(preview?.classList.contains("bg-background")).toBe(true);
    expect(preview?.className.includes("checkerboard")).toBe(
      background === "checkerboard" && fill,
    );
    expect(image?.className.includes("checkerboard")).toBe(
      background === "checkerboard" && !fill,
    );
    expect(preview?.style.backgroundColor).toBe("");
    const backdrop = container.querySelector<HTMLElement>(
      "[data-swipe-backdrop]",
    );
    expect(backdrop?.classList.contains("bg-background")).toBe(true);
    expect(backdrop?.className).not.toContain("checkerboard");
    expect(backdrop?.style.backgroundColor).toBe("");
  },
);

test("updates the canvas background when the underlying target changes and falls back without a color", () => {
  const first = { ...metadata, mime: "image/png" };
  const { container, rerender } = render(<Preview file={first} />);
  const firstColor = container.querySelector<HTMLElement>(
    "[data-swipe-preview]",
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
  expect(preview?.style.backgroundColor).toBe(
    getAverageColorFromBlurhash(next.blurhash),
  );
  expect(preview?.style.backgroundColor).not.toBe(firstColor);
  const backdrop = container.querySelector<HTMLElement>(
    '[data-swipe-backdrop="43"]',
  );
  expect(backdrop?.style.backgroundColor).toBe(
    `color-mix(in oklab, var(--background) 90%, ${getAverageColorFromBlurhash(next.blurhash)} 10%)`,
  );
  rerender(<Preview file={{ ...next, blurhash: null }} />);
  expect(preview?.classList.contains("bg-background")).toBe(true);
  expect(preview?.style.backgroundColor).toBe("");
  expect(backdrop?.style.backgroundColor).toBe("");
});

test("uses video metadata dimensions instead of native thumbnail dimensions", () => {
  const { container } = render(<Preview videoSizing="natural" />);
  const image = container.querySelector("img");
  expect(image?.getAttribute("src")).toBe("/thumbnail.png");
  expect(image?.getAttribute("width")).toBe("640");
  expect(image?.getAttribute("height")).toBe("360");
  expect(image?.style.width).toBe("640px");
  expect(image?.style.height).toBe("360px");
  expect(image?.className).toContain("object-contain");
  expect(image?.className).toContain("max-h-full");
  expect(image?.className).toContain("max-w-full");
});

test("fills the available area when zoom-to-fill is active", () => {
  const { container } = render(<Preview videoSizing="fill" />);
  const image = container.querySelector("img");
  expect(image?.style.width).toBe("100%");
  expect(image?.style.height).toBe("100%");
  expect(image?.className).toContain("object-contain");
});

test("uses the video start-expanded preference when there is no active video sizing override", () => {
  const { result } = renderHook(useFileViewerSettingsActions);
  act(() => result.current.setVideoStartExpanded(true));
  const { container, rerender } = render(<Preview />);
  expect(container.querySelector("img")?.style.width).toBe("100%");
  rerender(<Preview videoSizing="natural" />);
  expect(container.querySelector("img")?.style.width).toBe("640px");
});

test("preserves image background and sizing behavior", () => {
  const { container } = render(
    <Preview file={{ ...metadata, mime: "image/png" }} />,
  );
  const preview = container.querySelector<HTMLElement>("[data-swipe-preview]");
  const image = container.querySelector("img");
  expect(preview?.classList.contains("bg-black")).toBe(false);
  expect(preview?.style.backgroundColor).not.toBe("");
  expect(image?.getAttribute("src")).toBe("/file.png");
  expect(image?.style.width).toBe("");
  expect(image?.style.height).toBe("");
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
  },
);

test("preserves checkerboard backgrounds for image previews", () => {
  const { container } = render(
    <Preview
      file={{ ...metadata, mime: "image/png" }}
      background="checkerboard"
    />,
  );
  expect(container.querySelector("[data-swipe-preview]")?.className).toContain(
    "checkerboard",
  );
});
