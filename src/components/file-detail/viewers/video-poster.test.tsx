// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VideoPoster } from "./video-poster";

const { firstFrame } = vi.hoisted(() => ({
  firstFrame: vi.fn(() => false),
}));
vi.mock("@vidstack/react", () => ({
  useMediaProvider: () => null,
  isVideoProvider: () => false,
}));
vi.mock("./use-video-first-frame", () => ({ useVideoFirstFrame: firstFrame }));

const props = {
  fileUrl: "/video-42.mp4",
  blurhash: "LEHV6nWB2yk8pyo0adR*.7kCMdnj",
  width: 640,
  height: 360,
  zoomFill: false,
};

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  firstFrame.mockReset();
  firstFrame.mockReturnValue(false);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("keeps a dimmed video-sized blurhash on black while the video loads", () => {
  const { container } = render(<VideoPoster {...props} />);
  const poster = container.querySelector("[data-video-poster]");
  expect(poster?.classList.contains("bg-black")).toBe(true);
  expect(poster?.classList.contains("opacity-100")).toBe(true);
  expect(poster?.classList.contains("pointer-events-none")).toBe(true);
  expect(poster?.getAttribute("aria-hidden")).toBe("true");
  const canvas = container.querySelector("canvas[data-video-blurhash]");
  expect(container.querySelector("img")).toBeNull();
  expect(canvas?.getAttribute("width")).toBe("32");
  expect(canvas?.getAttribute("height")).toBe("32");
  expect(canvas?.classList.contains("size-full")).toBe(true);
  expect(canvas?.classList.contains("object-fill")).toBe(true);
  expect(canvas?.classList.contains("opacity-50")).toBe(true);
  expect(canvas?.classList.contains("motion-safe:animate-blurhash-pulse")).toBe(
    true,
  );
  expect(poster?.classList.contains("absolute")).toBe(true);
  expect(poster?.classList.contains("inset-0")).toBe(true);
  const frame = container.querySelector<HTMLElement>(
    "[data-video-blurhash-frame]",
  );
  expect(frame?.style.width).toBe(
    `min(640px, 100cqw, ${(640 / 360) * 100}cqh)`,
  );
  expect(frame?.style.height).toBe("min(360px, 100cqh, 56.25cqw)");
  expect(frame?.parentElement?.classList.contains("@container-size")).toBe(
    true,
  );
});

test("matches zoom-to-fill while preserving the video's aspect ratio", () => {
  const { container, rerender } = render(<VideoPoster {...props} />);
  const canvas = container.querySelector("[data-video-blurhash]");
  rerender(<VideoPoster {...props} zoomFill />);
  const frame = container.querySelector<HTMLElement>(
    "[data-video-blurhash-frame]",
  );
  expect(frame?.style.width).toBe(`min(100cqw, ${(640 / 360) * 100}cqh)`);
  expect(frame?.style.height).toBe("min(100cqh, 56.25cqw)");
  expect(container.querySelector("[data-video-blurhash]")).toBe(canvas);
});

test("reveals the first presented frame and restores the placeholder on source change", () => {
  const { container, rerender } = render(<VideoPoster {...props} />);
  const canvas = container.querySelector("[data-video-blurhash]");
  firstFrame.mockReturnValue(true);
  rerender(<VideoPoster {...props} />);
  const poster = container.querySelector("[data-video-poster]");
  expect(poster?.classList.contains("opacity-0")).toBe(true);
  expect(poster?.classList.contains("duration-200")).toBe(true);
  expect(poster?.classList.contains("motion-reduce:transition-none")).toBe(
    true,
  );
  expect(container.querySelector("[data-video-blurhash]")).toBe(canvas);
  expect(canvas?.classList.contains("motion-safe:animate-blurhash-pulse")).toBe(
    false,
  );
  firstFrame.mockReturnValue(false);
  rerender(<VideoPoster {...props} fileUrl="/video-43.mp4" />);
  expect(firstFrame).toHaveBeenLastCalledWith(null, "/video-43.mp4");
  expect(poster?.classList.contains("opacity-100")).toBe(true);
  expect(poster?.classList.contains("transition-none")).toBe(true);
  expect(canvas?.classList.contains("motion-safe:animate-blurhash-pulse")).toBe(
    true,
  );
});

test.each([null, undefined])(
  "uses black when the video has no blurhash: %s",
  (blurhash) => {
    const { container } = render(
      <VideoPoster {...props} blurhash={blurhash} />,
    );

    expect(container.querySelector("canvas, img")).toBeNull();
    expect(
      container
        .querySelector("[data-video-placeholder]")
        ?.classList.contains("bg-black"),
    ).toBe(true);
  },
);

test.each([{ width: undefined }, { height: 0 }])(
  "uses black when video dimensions are unavailable: %j",
  (dimensions) => {
    const { container } = render(<VideoPoster {...props} {...dimensions} />);
    expect(container.querySelector("canvas, img")).toBeNull();
    expect(
      container
        .querySelector("[data-video-placeholder]")
        ?.classList.contains("bg-black"),
    ).toBe(true);
  },
);
