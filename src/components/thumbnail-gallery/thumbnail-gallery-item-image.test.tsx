// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ThumbnailImage } from "./thumbnail-gallery-item-image";

vi.mock("@/hooks/use-url-with-api-key", () => {
  const media = (url: string) => ({ url, onLoad: vi.fn(), onError: vi.fn() });
  return {
    RenderFormat: { WEBP: 33 },
    useFullFileIdUrl: () => media("/original"),
    useThumbnailUrl: () => media("/thumbnail"),
    useRenderFileIdUrl: () => media("/render"),
  };
});

beforeEach(() => {
  vi.spyOn(window.screen, "width", "get").mockReturnValue(1920);
  vi.spyOn(window.screen, "height", "get").mockReturnValue(1080);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test.each([
  { source: "optimized", size: 1, expected: "/render" },
  { source: "optimized", size: null, expected: "/render" },
  { source: "original", size: 1, expected: "/original" },
  { source: "thumbnail", size: 1, expected: "/thumbnail" },
] as const)(
  "preserves source choice while recognizing massive bitmaps: %o",
  ({ source, size, expected }) => {
    const { container } = render(
      <ThumbnailImage
        fileId={42}
        mime="image/png"
        width={15000}
        height={14335}
        size={size}
        source={source}
        optimizeSizeThresholdMB={20}
      />,
    );
    expect(container.querySelector("img")?.getAttribute("src")).toBe(expected);
  },
);

test.each([
  { size: 1, numFrames: 2, expected: "/original" },
  { size: 100 * 1024 * 1024, numFrames: 2, expected: "/thumbnail" },
  { size: null, numFrames: 2, expected: "/thumbnail" },
])("preserves animated-image policy: %o", ({ size, numFrames, expected }) => {
  const { container } = render(
    <ThumbnailImage
      fileId={42}
      mime="image/png"
      width={15000}
      height={14335}
      size={size}
      numFrames={numFrames}
      source="optimized"
    />,
  );
  expect(container.querySelector("img")?.getAttribute("src")).toBe(expected);
});
