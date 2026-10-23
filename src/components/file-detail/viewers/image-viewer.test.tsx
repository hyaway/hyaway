// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ImageViewer } from "./image-viewer";

const STAGE_WIDTH = 1516;
const STAGE_HEIGHT = 1001;
const IMAGE_WIDTH = 1100;
const IMAGE_HEIGHT = 770;
let stageSize = { width: STAGE_WIDTH, height: STAGE_HEIGHT };

beforeEach(() => {
  stageSize = { width: STAGE_WIDTH, height: STAGE_HEIGHT };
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
    IMAGE_HEIGHT + 64,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalWidth", "get").mockReturnValue(
    IMAGE_WIDTH,
  );
  vi.spyOn(HTMLImageElement.prototype, "naturalHeight", "get").mockReturnValue(
    IMAGE_HEIGHT,
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function openViewer() {
  const { container } = render(
    <ImageViewer
      fileId={42}
      fileUrl="/test-image.png"
      onLoad={vi.fn()}
      onError={vi.fn()}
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
  return { wrapper, content };
}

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

test("hides the next inline image immediately and only fades it in after loading", () => {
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
  expect(firstImage.className).toContain("opacity-100");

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
  expect(nextImage.className).toContain("opacity-0");
  expect(nextImage.className).not.toContain("transition-opacity");

  fireEvent.load(nextImage);
  expect(nextImage.className).toContain("opacity-100");
  expect(nextImage.className).toContain("transition-opacity");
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
