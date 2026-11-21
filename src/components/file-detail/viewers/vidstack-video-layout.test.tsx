// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { createRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MediaPlayer } from "@vidstack/react";
import { VidstackVideoLayout } from "./vidstack-video-layout";
import type { ComponentRef } from "react";

function nextFrame() {
  return act(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      }),
  );
}

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  for (const name of ["IntersectionObserver", "ResizeObserver"])
    vi.stubGlobal(
      name,
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  vi.stubGlobal(
    "VTTCue",
    class {
      constructor(startTime: number, endTime: number, text: string) {
        Object.assign(this, { startTime, endTime, text });
      }
    },
  );
});
afterEach(async () => {
  await nextFrame();
  cleanup();
  vi.unstubAllGlobals();
});

test.each([
  [320, 640],
  [1024, 720],
])(
  "native touch volume keeps its button after unmuting and only shows the bar on fine pointers (%i x %i)",
  async (width, height) => {
    const ref = createRef<ComponentRef<typeof MediaPlayer>>();
    const { container } = render(
      <MediaPlayer
        ref={ref}
        viewType="video"
        streamType="on-demand"
        load="eager"
      >
        <VidstackVideoLayout
          zoomFill={false}
          isTheater={false}
          activeTheme="dark"
        />
      </MediaPlayer>,
    );
    await screen.findByRole("button", { name: "Mute" });
    await nextFrame();
    const player = ref.current;
    if (!player) throw new Error("Media player did not mount");
    await act(() => {
      player.$state.width.set(width);
      player.$state.height.set(height);
      player.$state.pointer.set("coarse");
      player.$state.muted.set(true);
      return Promise.resolve();
    });
    const mute = await screen.findByRole("button", { name: "Mute" });
    expect(
      container.querySelector(".vds-video-layout")?.getAttribute("data-size"),
    ).toBe(width < 576 || height < 380 ? "sm" : "lg");
    expect(screen.queryByRole("slider", { name: "Volume" })).toBeNull();
    await act(() => Promise.resolve(player.$state.muted.set(false)));
    expect(screen.getByRole("button", { name: "Mute" })).toBe(mute);
    expect(mute.isConnected).toBe(true);
    expect(screen.queryByRole("slider", { name: "Volume" })).toBeNull();
    await act(() => Promise.resolve(player.$state.pointer.set("fine")));
    expect(screen.getByRole("slider", { name: "Volume" })).toBeTruthy();
  },
);

test("sizing visibility follows native player dimensions across compact and normal layouts", async () => {
  const ref = createRef<ComponentRef<typeof MediaPlayer>>();
  const toggle = vi.fn();
  const layout = (
    zoomFill: boolean,
    naturalWidth = 320,
    naturalHeight = 180,
  ) => (
    <MediaPlayer ref={ref} viewType="video" streamType="on-demand" load="eager">
      <VidstackVideoLayout
        zoomFill={zoomFill}
        onZoomToggle={toggle}
        naturalWidth={naturalWidth}
        naturalHeight={naturalHeight}
        isTheater={false}
        activeTheme="dark"
      />
    </MediaPlayer>
  );
  const { container, rerender } = render(layout(false));
  await screen.findByRole("button", { name: "Mute" });
  await nextFrame();
  const player = ref.current;
  if (!player) throw new Error("Media player did not mount");
  expect(screen.queryByRole("button", { name: "Fit to viewer" })).toBeNull();
  await act(() => {
    player.$state.width.set(480);
    player.$state.height.set(360);
    return Promise.resolve();
  });
  expect(screen.getByRole("button", { name: "Fit to viewer" })).toBeTruthy();
  expect(
    container.querySelector(".vds-video-layout")?.getAttribute("data-size"),
  ).toBe("sm");
  await nextFrame();
  await act(() => {
    player.$state.width.set(1024);
    player.$state.height.set(720);
    return Promise.resolve();
  });
  expect(screen.getByRole("button", { name: "Fit to viewer" })).toBeTruthy();
  expect(
    container.querySelector(".vds-video-layout")?.getAttribute("data-size"),
  ).toBe("lg");
  await nextFrame();
  rerender(layout(true));
  expect(screen.getByRole("button", { name: "Use natural size" })).toBeTruthy();
  rerender(layout(true, 1024, 720));
  expect(screen.queryByRole("button", { name: "Use natural size" })).toBeNull();
  rerender(layout(true));
  expect(screen.getByRole("button", { name: "Use natural size" })).toBeTruthy();
  await act(() => Promise.resolve(player.$state.height.set(180)));
  expect(screen.queryByRole("button", { name: "Use natural size" })).toBeNull();
  expect(toggle).not.toHaveBeenCalled();
});
