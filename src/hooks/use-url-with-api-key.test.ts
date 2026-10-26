// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  useImageDetailCheckpoints,
  useImagePreviewUrl,
  usePrefetchFileImage,
  usePrefetchFileThumbnail,
  useRenderFileIdUrl,
} from "./use-url-with-api-key";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import {
  HYDRUS_API_HEADER_ACCESS_KEY,
  HYDRUS_API_HEADER_SESSION_KEY,
} from "@/integrations/hydrus-api/models";

const auth = vi.hoisted(() => ({
  useSession: false,
  accessKey: "test-access",
  sessionKey: "test-session",
}));
const renderSettings = vi.hoisted(() => ({ quality: 90, thresholdMB: 1 }));

vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useApiEndpoint: () => "http://hydrus.test",
  useApiAccessKey: () => auth.accessKey,
  useApiSessionKey: () => auth.sessionKey,
  useAuthWithSessionKey: () => auth.useSession,
}));
vi.mock("@/integrations/hydrus-api/clients/session-key-client", () => ({
  refreshSessionKey: vi.fn(),
}));
vi.mock("@/stores/gallery-settings-store", () => ({
  useGalleryRenderQuality: () => renderSettings.quality,
  useGalleryOptimizeSizeThresholdMB: () => renderSettings.thresholdMB,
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
  auth.useSession = false;
  auth.sessionKey = "test-session";
  renderSettings.quality = 90;
  renderSettings.thresholdMB = 1;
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

test("warms a low-priority authenticated thumbnail without requiring metadata", () => {
  renderHook(() => usePrefetchFileThumbnail(42));
  expect(images).toHaveLength(1);
  expect(images[0].fetchPriority).toBe("low");
  const url = new URL(images[0].src);
  expect(url.pathname).toBe("/get_files/thumbnail");
  expect(url.searchParams.get("file_id")).toBe("42");
  expect(url.searchParams.get(HYDRUS_API_HEADER_ACCESS_KEY)).toBe(
    "test-access",
  );
});

test.each([null, 0])("does not request a missing neighbor %s", (id) => {
  renderHook(() => usePrefetchFileThumbnail(id));
  expect(images).toHaveLength(0);
});

test("does not repeat warming until the neighboring file changes", () => {
  const { rerender } = renderHook(({ id }) => usePrefetchFileThumbnail(id), {
    initialProps: { id: 42 },
  });
  rerender({ id: 42 });
  expect(images).toHaveLength(1);
  rerender({ id: 43 });
  expect(images).toHaveLength(2);
  expect(new URL(images[1].src).searchParams.get("file_id")).toBe("43");
});

test("uses refreshed session credentials for subsequent thumbnail warming", () => {
  auth.useSession = true;
  const { rerender } = renderHook(() => usePrefetchFileThumbnail(42));
  expect(
    new URL(images[0].src).searchParams.get(HYDRUS_API_HEADER_SESSION_KEY),
  ).toBe("test-session");
  auth.sessionKey = "refreshed-test-session";
  rerender();
  expect(images).toHaveLength(2);
  expect(
    new URL(images[1].src).searchParams.get(HYDRUS_API_HEADER_SESSION_KEY),
  ).toBe("refreshed-test-session");
});

test("uses a screen-sized WebP for large background images without consulting the gallery source mode", () => {
  const { result } = renderHook(() => useImagePreviewUrl(42, largeImage));
  const url = new URL(result.current.url);
  expect(url.pathname).toBe("/get_files/render");
  expect(url.searchParams.get("file_id")).toBe("42");
  expect(url.searchParams.get("render_format")).toBe("33");
  expect(url.searchParams.get("render_quality")).toBe("101");
  expect(url.searchParams.get("width")).toBe("1920");
  expect(url.searchParams.get("height")).toBe("960");
});

test("uses physical-screen dimensions for high-DPI previews", () => {
  vi.stubGlobal("devicePixelRatio", 2);
  const { result } = renderHook(() => useImagePreviewUrl(42, largeImage));
  const url = new URL(result.current.url);
  expect(url.searchParams.get("width")).toBe("3840");
  expect(url.searchParams.get("height")).toBe("1920");
});

test("optimizes a massive bitmap even below the file threshold or with unknown file size", () => {
  renderSettings.thresholdMB = 20;
  const initialProps: { size: number | null } = { size: 1 };
  const { result, rerender } = renderHook(
    ({ size }: { size: number | null }) =>
      useImagePreviewUrl(42, {
        ...largeImage,
        width: 15000,
        height: 14335,
        size,
      }),
    { initialProps },
  );
  expect(result.current.deferOriginal).toBe(true);
  rerender({ size: null });
  expect(new URL(result.current.url).pathname).toBe("/get_files/render");
  expect(result.current.deferOriginal).toBe(true);
});

test("builds lossless checkpoints without prefetching detail or originals", () => {
  renderSettings.quality = 40;
  const { result } = renderHook(() =>
    useImageDetailCheckpoints(42, 15000, 14335, { width: 1507, height: 1440 }),
  );
  expect(result.current).toHaveLength(1);
  const source = result.current[0];
  const url = new URL(source.url);
  expect(url.searchParams.get("render_quality")).toBe("101");
  expect(url.searchParams.get("render_format")).toBe("33");
  expect(url.searchParams.get("width")).toBe(String(source.width));
  expect(url.searchParams.get("height")).toBe(String(source.height));
  expect(source.width * source.height * 4).toBeLessThanOrEqual(
    50 * 1024 * 1024,
  );
  expect(images).toHaveLength(0);
});

test.each([
  { sizeMB: 0.5, cutoff: 0, defer: true },
  { sizeMB: 0.5, cutoff: 0.5, defer: false },
  { sizeMB: 0.75, cutoff: 0.5, defer: true },
  { sizeMB: 0.5, cutoff: 1, defer: false },
  { sizeMB: 1, cutoff: 1, defer: false },
  { sizeMB: 1.5, cutoff: 1, defer: true },
  { sizeMB: 2, cutoff: 2, defer: false },
  { sizeMB: 3, cutoff: 2, defer: true },
])(
  "defers the active original at the configured $cutoff MiB cutoff for a $sizeMB MiB image",
  ({ sizeMB, cutoff, defer }) => {
    renderSettings.thresholdMB = cutoff;
    const { result } = renderHook(() =>
      useImagePreviewUrl(42, {
        ...largeImage,
        size: sizeMB * 1024 * 1024,
      }),
    );
    expect(result.current.deferOriginal).toBe(defer);
    expect(result.current.width).toBe(defer ? 1920 : largeImage.width);
    expect(result.current.height).toBe(defer ? 960 : largeImage.height);
    expect(new URL(result.current.url).pathname).toBe(
      defer ? "/get_files/render" : "/get_files/file",
    );
  },
);

test.each([
  { name: "unknown file size", file: { ...largeImage, size: null } },
  {
    name: "below the size threshold",
    file: { ...largeImage, size: 1024 * 1024 },
  },
  {
    name: "already fits the screen",
    file: { ...largeImage, width: 800, height: 600 },
  },
  { name: "animated PNG", file: { ...largeImage, num_frames: 2 } },
  {
    name: "animated GIF",
    file: { ...largeImage, mime: "image/gif", num_frames: 10 },
  },
  {
    name: "unsupported render type",
    file: { ...largeImage, mime: "image/svg+xml" },
  },
  { name: "missing dimensions", file: { ...largeImage, width: 0, height: 0 } },
])("keeps the original for an image that is $name", ({ file }) => {
  const { result } = renderHook(() => useImagePreviewUrl(42, file));
  expect(new URL(result.current.url).pathname).toBe("/get_files/file");
});

test("keeps viewer previews lossless independently of gallery quality while honoring its size threshold", () => {
  const file = { ...largeImage, size: 10 * 1024 * 1024 };
  const { result, rerender } = renderHook(() => useImagePreviewUrl(42, file));
  const initialUrl = result.current.url;
  renderSettings.quality = 72;
  rerender();
  expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
    "101",
  );
  expect(result.current.url).toBe(initialUrl);
  renderSettings.thresholdMB = 20;
  rerender();
  expect(new URL(result.current.url).pathname).toBe("/get_files/file");
  renderSettings.thresholdMB = 0;
  rerender();
  expect(new URL(result.current.url).pathname).toBe("/get_files/render");
});

test("renders project previews within screen bounds while preserving full-size rendering for small projects", () => {
  const file = { ...largeImage, mime: "application/x-krita" };
  const { result, rerender } = renderHook(
    ({ metadata }) => useImagePreviewUrl(42, metadata),
    { initialProps: { metadata: file } },
  );
  let url = new URL(result.current.url);
  expect(url.pathname).toBe("/get_files/render");
  expect(url.searchParams.get("width")).toBe("1920");
  expect(url.searchParams.get("render_quality")).toBe("101");
  expect(result.current.deferOriginal).toBe(true);
  rerender({ metadata: { ...file, width: 800, height: 600 } });
  url = new URL(result.current.url);
  expect(url.pathname).toBe("/get_files/render");
  expect(url.searchParams.get("width")).toBe("800");
  expect(url.searchParams.get("height")).toBe("600");
  expect(url.searchParams.get("render_quality")).toBe("95");
  expect(result.current.deferOriginal).toBe(false);
});

test("prefetches exactly the source used by a background card instead of its original", () => {
  const preview = renderHook(() => useImagePreviewUrl(42, largeImage));
  const prefetch = renderHook(() => usePrefetchFileImage(largeImage));
  expect(images).toHaveLength(1);
  expect(images[0].src).toBe(preview.result.current.url);
  expect(new URL(images[0].src).pathname).toBe("/get_files/render");
  renderSettings.quality = 40;
  prefetch.rerender();
  expect(images).toHaveLength(1);
});

test.each([72, 99, 100])(
  "still respects caller quality %s outside the optimized viewer policy",
  (quality) => {
    const { result } = renderHook(() =>
      useRenderFileIdUrl(42, { renderFormat: 33, renderQuality: quality }),
    );
    expect(new URL(result.current.url).searchParams.get("render_quality")).toBe(
      String(quality),
    );
  },
);

test("does not prefetch originals for missing metadata or non-image files", () => {
  renderHook(() => usePrefetchFileImage(undefined));
  renderHook(() => usePrefetchFileImage({ ...largeImage, mime: "video/mp4" }));
  expect(images).toHaveLength(0);
});
