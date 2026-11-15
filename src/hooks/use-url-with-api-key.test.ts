// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  useDownloadFileIdUrl,
  useFileActionUrls,
  useFullFileIdUrl,
  useImageDetailCheckpoints,
  useImagePreviewUrl,
  usePrefetchFileImage,
  useRenderFileIdUrl,
  useThumbnailUrl,
} from "./use-url-with-api-key";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

const settings = vi.hoisted(() => ({
  resize: true,
  quality: 100,
  useSession: false,
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useApiEndpoint: () => "http://hydrus.test",
  useApiAccessKey: () => "test-access",
  useApiSessionKey: () => "test-session",
  useAuthWithSessionKey: () => settings.useSession,
}));
vi.mock("@/integrations/hydrus-api/clients/session-key-client", () => ({
  refreshSessionKey: vi.fn(),
}));
vi.mock("@/stores/file-viewer-settings-store", () => ({
  useResizeInitialImage: () => settings.resize,
  useInitialPreviewQuality: () => settings.quality,
}));

const images: Array<{ src: string; fetchPriority: string }> = [];
const largeImage: FileMetadata = {
  file_id: 42,
  mime: "image/png",
  width: 4000,
  height: 2000,
  size: 100 * 1024 * 1024,
  num_frames: 1,
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "image",
  has_audio: false,
  hash: "test",
  num_words: null,
};

beforeEach(() => {
  images.length = 0;
  settings.resize = true;
  settings.quality = 100;
  settings.useSession = false;
  vi.spyOn(window.screen, "width", "get").mockReturnValue(1920);
  vi.spyOn(window.screen, "height", "get").mockReturnValue(1080);
  vi.stubGlobal("devicePixelRatio", 1);
  vi.stubGlobal(
    "Image",
    class {
      src = "";
      fetchPriority = "auto";
      constructor() {
        images.push(this);
      }
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("builds per-file action URLs with the same current auth as media hooks", () => {
  const { result, rerender } = renderHook(() => ({
    build: useFileActionUrls(),
    file: useFullFileIdUrl(42).url,
    thumbnail: useThumbnailUrl(42).url,
    download: useDownloadFileIdUrl(42),
  }));
  expect(result.current.build(42)).toEqual({
    fileUrl: result.current.file,
    thumbnailUrl: result.current.thumbnail,
    downloadUrl: result.current.download,
  });
  settings.useSession = true;
  rerender();
  expect(result.current.build(42)).toEqual({
    fileUrl: result.current.file,
    thumbnailUrl: result.current.thumbnail,
    downloadUrl: result.current.download,
  });
  expect(result.current.build(43).fileUrl).toContain("file_id=43");
});

test.each([40, 72, 99, 100])(
  "resizes initial images using shared quality %s",
  (quality) => {
    settings.quality = quality;
    const { result } = renderHook(() => useImagePreviewUrl(42, largeImage));
    const url = new URL(result.current.url);
    expect(url.pathname).toBe("/get_files/render");
    expect(url.searchParams.get("render_format")).toBe("33");
    expect(url.searchParams.get("render_quality")).toBe(
      String(quality === 100 ? 101 : quality),
    );
    expect(url.searchParams.get("width")).toBe("1920");
    expect(url.searchParams.get("height")).toBe("960");
    expect(result.current.deferOriginal).toBe(true);
  },
);

test("uses physical-screen dimensions on high-DPI screens", () => {
  vi.stubGlobal("devicePixelRatio", 2);
  const { result } = renderHook(() => useImagePreviewUrl(42, largeImage));
  const url = new URL(result.current.url);
  expect(url.searchParams.get("width")).toBe("3840");
  expect(url.searchParams.get("height")).toBe("1920");
});

test.each([null, 100, 1024 * 1024, 100 * 1024 * 1024])(
  "resizes oversized images regardless of encoded file size %s",
  (size) => {
    const metadata = { ...largeImage, size };
    const { result } = renderHook(() => useImagePreviewUrl(42, metadata));
    expect(new URL(result.current.url).pathname).toBe("/get_files/render");
    expect(result.current.deferOriginal).toBe(true);
  },
);

test("loads originals directly when resizing is disabled and can reenable initial resizing", () => {
  const { result, rerender } = renderHook(() =>
    useImagePreviewUrl(42, largeImage),
  );
  settings.resize = false;
  rerender();
  expect(new URL(result.current.url).pathname).toBe("/get_files/file");
  expect(result.current.width).toBe(4000);
  expect(result.current.height).toBe(2000);
  expect(result.current.deferOriginal).toBe(false);
  settings.resize = true;
  settings.quality = 72;
  rerender();
  expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
    "72",
  );
  expect(result.current.deferOriginal).toBe(true);
});

test.each([
  { width: 800, height: 600 },
  { width: 1920, height: 1080 },
  { width: 0, height: 0 },
  { num_frames: 2 },
  { mime: "image/gif", num_frames: 10 },
  { mime: "image/svg+xml" },
])(
  "preserves fitting, animated, unsupported, or unknown-dimension sources: %o",
  (overrides) => {
    const { result } = renderHook(() =>
      useImagePreviewUrl(42, { ...largeImage, ...overrides }),
    );
    expect(new URL(result.current.url).pathname).toBe("/get_files/file");
    expect(result.current.deferOriginal).toBe(false);
  },
);

test("applies preview quality only to resized projects, not full-size project renders", () => {
  settings.quality = 40;
  const project = { ...largeImage, mime: "application/x-krita" };
  const { result, rerender } = renderHook(
    ({ metadata }) => useImagePreviewUrl(42, metadata),
    { initialProps: { metadata: project } },
  );
  expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
    "40",
  );
  expect(new URL(result.current.url).searchParams.get("width")).toBe("1920");
  settings.resize = false;
  rerender({ metadata: project });
  expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
    "95",
  );
  expect(new URL(result.current.url).searchParams.get("width")).toBe("4000");
  expect(result.current.deferOriginal).toBe(false);
  settings.resize = true;
  rerender({ metadata: { ...project, width: 800, height: 600 } });
  expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
    "95",
  );
  expect(new URL(result.current.url).searchParams.get("width")).toBe("800");
  expect(result.current.deferOriginal).toBe(false);
});

test("keeps all detail checkpoints lossless without requesting their images", () => {
  settings.quality = 40;
  const { result } = renderHook(() =>
    useImageDetailCheckpoints(42, 15000, 14335, { width: 1507, height: 1440 }),
  );
  const budgets = [16, 32, 64, 128, 256, 512];
  expect(result.current).toHaveLength(budgets.length);
  result.current.forEach((source, index) => {
    const url = new URL(source.url);
    expect(source.key).toBe(`bitmap-${budgets[index]}`);
    expect(url.searchParams.get("render_quality")).toBe("101");
    expect(url.searchParams.get("width")).toBe(String(source.width));
    expect(url.searchParams.get("height")).toBe(String(source.height));
    expect(source.width * source.height * 4).toBeLessThanOrEqual(
      budgets[index] * 1048576,
    );
  });
  expect(images).toHaveLength(0);
});

test("prefetches exactly the current initial preview including shared quality changes", () => {
  const preview = renderHook(() => useImagePreviewUrl(42, largeImage));
  const prefetch = renderHook(() => usePrefetchFileImage(largeImage));
  expect(images).toHaveLength(1);
  expect(images[0].src).toBe(preview.result.current.url);
  expect(images[0].fetchPriority).toBe("low");
  settings.quality = 40;
  preview.rerender();
  prefetch.rerender();
  expect(images[1].src).toBe(preview.result.current.url);
  expect(new URL(images[1].src).searchParams.get("render_quality")).toBe("40");
});

test.each([72, 100])(
  "leaves caller render quality %s unchanged outside viewer preview policy",
  (quality) => {
    const { result } = renderHook(() =>
      useRenderFileIdUrl(42, { renderFormat: 33, renderQuality: quality }),
    );
    expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
      String(quality),
    );
  },
);

test("does not prefetch for missing metadata or non-image files", () => {
  renderHook(() => usePrefetchFileImage(undefined));
  renderHook(() => usePrefetchFileImage({ ...largeImage, mime: "video/mp4" }));
  expect(images).toHaveLength(0);
});
