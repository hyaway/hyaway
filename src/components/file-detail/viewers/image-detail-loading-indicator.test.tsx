// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ImageDetailLoadingIndicator } from "./image-detail-loading-indicator";

let imageBounds = new DOMRect(250, 180, 800, 2000);
const disconnect = vi.fn();
const frames: Array<FrameRequestCallback> = [];

beforeEach(() => {
  imageBounds = new DOMRect(250, 180, 800, 2000);
  frames.length = 0;
  vi.clearAllMocks();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return this.getAttribute("role") === "status"
        ? new DOMRect(0, 56, 1400, 696)
        : imageBounds;
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    frames.push(callback),
  );
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("uses an inset outline without filling the image or intercepting input", () => {
  render(<ImageDetailLoadingIndicator />);
  const outline = screen.getByRole("status", { name: "Loading image detail" });
  expect(outline.classList.contains("inset-0")).toBe(true);
  expect(outline.classList.contains("ring-6")).toBe(true);
  expect(outline.classList.contains("ring-inset")).toBe(true);
  expect(outline.classList.contains("pointer-events-none")).toBe(true);
  expect(outline.className).not.toContain("bg-primary");
  expect(outline.classList.contains("motion-safe:animate-pulse")).toBe(true);
});

test("fits all four edges to the visible image area when expanded content scrolls", () => {
  const { container, unmount } = render(
    <div>
      <ImageDetailLoadingIndicator fixed />
    </div>,
  );
  const outline = container.querySelector<HTMLElement>(
    "[data-loading-outline]",
  );
  if (!outline) throw new Error("Outline missing");
  expect(outline.style.left).toBe("250px");
  expect(outline.style.top).toBe("124px");
  expect(outline.style.width).toBe("800px");
  expect(outline.style.height).toBe("572px");

  imageBounds = new DOMRect(250, -200, 800, 2000);
  act(() => {
    window.dispatchEvent(new Event("scroll"));
    window.dispatchEvent(new Event("scroll"));
  });
  expect(frames).toHaveLength(1);
  act(() => frames.shift()?.(0));
  expect(outline.style.top).toBe("0px");
  expect(outline.style.height).toBe("696px");

  imageBounds = new DOMRect(250, -1600, 800, 2000);
  act(() => window.dispatchEvent(new Event("scroll")));
  act(() => frames.shift()?.(0));
  expect(outline.style.height).toBe("344px");
  imageBounds = new DOMRect(250, -2200, 800, 2000);
  act(() => window.dispatchEvent(new Event("scroll")));
  act(() => frames.shift()?.(0));
  expect(outline.style.display).toBe("none");
  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});
