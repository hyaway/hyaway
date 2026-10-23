// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VideoPoster } from "./video-poster";

const { firstFrame, thumbnailLoad, thumbnailError } = vi.hoisted(() => ({
  firstFrame: vi.fn(() => false),
  thumbnailLoad: vi.fn(),
  thumbnailError: vi.fn(),
}));
vi.mock("@vidstack/react", () => ({
  useMediaProvider: () => null,
  isVideoProvider: () => false,
}));
vi.mock("./use-video-first-frame", () => ({ useVideoFirstFrame: firstFrame }));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useThumbnailUrl: (id: number) => ({
    url: `/thumbnail-${id}.png`,
    onLoad: thumbnailLoad,
    onError: thumbnailError,
  }),
}));

const props = {
  fileId: 42,
  fileUrl: "/video-42.mp4",
  width: 640,
  height: 360,
  zoomFill: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  firstFrame.mockReturnValue(false);
});
afterEach(cleanup);

test("keeps a black, correctly sized poster visible before the first frame", () => {
  const { container } = render(<VideoPoster {...props} />);
  const poster = container.querySelector("[data-video-poster]");
  const image = container.querySelector("img");
  expect(poster?.classList.contains("bg-black")).toBe(true);
  expect(poster?.classList.contains("opacity-100")).toBe(true);
  expect(poster?.classList.contains("pointer-events-none")).toBe(true);
  expect(image?.getAttribute("src")).toBe("/thumbnail-42.png");
  expect(image?.style.width).toBe("640px");
  expect(image?.style.height).toBe("360px");
  if (!image) throw new Error("Poster image did not mount");
  fireEvent.load(image);
  expect(thumbnailLoad).toHaveBeenCalledOnce();
});

test("fades only the poster after presentation, without changing its geometry", () => {
  const { container, rerender } = render(<VideoPoster {...props} />);
  firstFrame.mockReturnValue(true);
  rerender(<VideoPoster {...props} />);
  const poster = container.querySelector("[data-video-poster]");
  expect(poster?.classList.contains("opacity-0")).toBe(true);
  expect(poster?.classList.contains("duration-150")).toBe(true);
  expect(poster?.classList.contains("motion-reduce:transition-none")).toBe(
    true,
  );
  expect(container.querySelector("img")?.style.width).toBe("640px");
  firstFrame.mockReturnValue(false);
  rerender(<VideoPoster {...props} fileId={43} fileUrl="/video-43.mp4" />);
  expect(poster?.classList.contains("opacity-100")).toBe(true);
  expect(poster?.classList.contains("transition-none")).toBe(true);
  expect(container.querySelector("img")?.getAttribute("src")).toBe(
    "/thumbnail-43.png",
  );
});

test("matches zoom-to-fill sizing", () => {
  const { container } = render(<VideoPoster {...props} zoomFill />);
  const image = container.querySelector("img");
  expect(image?.style.width).toBe("100%");
  expect(image?.style.height).toBe("100%");
  expect(image?.classList.contains("object-contain")).toBe(true);
});

test("uses the thumbnail error handler without blocking the video's reveal", () => {
  const { container, rerender } = render(<VideoPoster {...props} />);
  const image = container.querySelector("img");
  if (!image) throw new Error("Poster image did not mount");
  fireEvent.error(image);
  expect(thumbnailError).toHaveBeenCalledOnce();
  expect(image.classList.contains("invisible")).toBe(true);
  firstFrame.mockReturnValue(true);
  rerender(<VideoPoster {...props} />);
  expect(
    container
      .querySelector("[data-video-poster]")
      ?.classList.contains("opacity-0"),
  ).toBe(true);
});
