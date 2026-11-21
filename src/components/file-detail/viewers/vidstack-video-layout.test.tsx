// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { createRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MediaPlayer } from "@vidstack/react";
import { VidstackVideoLayout } from "./vidstack-video-layout";
import type { ComponentRef } from "react";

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
afterEach(() => {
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
