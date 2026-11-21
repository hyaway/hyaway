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
import {
  useFileViewerSettingsActions,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";
import { AudioPlayerLayout } from "./audio-player-layout";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

const { thumbnailLoad, thumbnailError } = vi.hoisted(() => ({
  thumbnailLoad: vi.fn(),
  thumbnailError: vi.fn(),
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useThumbnailUrl: (id: number) => ({
    url: `/thumbnail-${id}.png`,
    onLoad: thumbnailLoad,
    onError: thumbnailError,
  }),
}));

let settings: ReturnType<typeof useFileViewerSettingsActions>;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  settings = renderHook(useFileViewerSettingsActions).result.current;
  act(() => settings.reset());
});
afterEach(() => {
  cleanup();
  act(() => settings.reset());
  vi.unstubAllGlobals();
});

function Layout({
  ready = false,
  fileId = 42,
  background,
  stackControls = false,
}: {
  ready?: boolean;
  fileId?: number;
  background?: ImageBackground;
  stackControls?: boolean;
}) {
  return (
    <AudioPlayerLayout
      fileId={fileId}
      blurhash="LEHV6nWB2yk8pyo0adR*.7kCMdnj"
      controlsVisible={ready}
      imageBackground={background}
      stackControls={stackControls}
    >
      <button type="button">Play</button>
    </AudioPlayerLayout>
  );
}

test("shows the same thumbnail as the swipe preview while controls are loading", () => {
  const { container } = render(<Layout />);
  const artwork = screen.getByAltText("Artwork for file 42");
  const controls = container.querySelector("[data-audio-controls]");
  expect(artwork.getAttribute("src")).toBe("/thumbnail-42.png");
  expect(controls?.getAttribute("aria-hidden")).toBe("true");
  expect(controls?.hasAttribute("inert")).toBe(true);
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  fireEvent.load(artwork);
  expect(thumbnailLoad).toHaveBeenCalledOnce();
});

test("reveals controls below the same artwork without blocking player menus", () => {
  const { container, rerender } = render(<Layout />);
  const artwork = screen.getByAltText("Artwork for file 42");
  rerender(<Layout ready />);
  const controls = container.querySelector("[data-audio-controls]");
  expect(screen.getByAltText("Artwork for file 42")).toBe(artwork);
  expect(controls?.getAttribute("aria-hidden")).toBe("false");
  expect(controls?.hasAttribute("inert")).toBe(false);
  expect(controls?.classList.contains("overflow-visible")).toBe(true);
  expect(controls?.classList.contains("absolute")).toBe(true);
  expect(controls?.firstElementChild?.classList.contains("w-full")).toBe(true);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("keeps the control surface visible while loading without exposing its buttons", () => {
  const { container, rerender } = render(<Layout stackControls />);
  const controls = container.querySelector<HTMLElement>(
    "[data-audio-controls]",
  )!;
  expect(controls.style.opacity).not.toBe("0");
  expect(controls.hasAttribute("inert")).toBe(true);
  expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
  rerender(<Layout stackControls ready />);
  expect(container.querySelector("[data-audio-controls]")).toBe(controls);
  expect(controls.style.opacity).not.toBe("0");
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("uses the viewer's selected average background without changing the saved setting", () => {
  act(() => {
    settings.setImageBackground("checkerboard");
    settings.setFillCanvasBackground(true);
  });
  const { container } = render(<Layout background="average" ready />);
  const { result } = renderHook(useImageBackground);
  expect(result.current).toBe("checkerboard");
  expect(
    container.querySelector<HTMLElement>("[data-audio-artwork-layout]")?.style
      .backgroundColor,
  ).not.toBe("");
});

test("uses the same average-color canvas background as the swipe preview", () => {
  act(() => {
    settings.setImageBackground("average");
    settings.setFillCanvasBackground(true);
  });
  const { container } = render(<Layout />);
  const layout = container.querySelector<HTMLElement>(
    "[data-audio-artwork-layout]",
  );
  expect(layout?.style.backgroundColor).not.toBe("");
  expect(screen.getByAltText("Artwork for file 42").style.backgroundColor).toBe(
    "",
  );
});

test.each([true, false])(
  "uses the default background instead of checkerboard with fill=%s",
  (fill) => {
    act(() => {
      settings.setImageBackground("checkerboard");
      settings.setFillCanvasBackground(fill);
    });
    const { container } = render(<Layout />);
    expect(
      container.querySelector("[data-audio-artwork-layout]")?.className,
    ).not.toContain("checkerboard");
    expect(screen.getByAltText("Artwork for file 42").className).not.toContain(
      "checkerboard",
    );
    if (fill)
      expect(
        container
          .querySelector("[data-audio-artwork-layout]")
          ?.classList.contains("bg-background"),
      ).toBe(true);
    else
      expect(
        screen
          .getByAltText("Artwork for file 42")
          .classList.contains("bg-background"),
      ).toBe(true);
  },
);

test("handles failed artwork without hiding playback controls", () => {
  const { rerender } = render(<Layout ready />);
  const artwork = screen.getByAltText("Artwork for file 42");
  fireEvent.error(artwork);
  expect(thumbnailError).toHaveBeenCalledOnce();
  expect(screen.getByText("Artwork unavailable")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  rerender(<Layout ready fileId={43} />);
  expect(screen.queryByText("Artwork unavailable")).toBeNull();
  expect(
    screen.getByAltText("Artwork for file 43").classList.contains("hidden"),
  ).toBe(false);
});
