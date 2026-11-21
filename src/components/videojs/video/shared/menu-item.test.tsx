// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  Container,
  createPlayer,
  fullscreenFeature,
  playbackRateFeature,
} from "@videojs/react";
import { Audio } from "@videojs/react/audio";
import { Video, VideoPlayer } from "@videojs/react/video";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { MenuItem } from "./menu-item";
import { FullscreenMenuItem } from "./screen-controls";
import { SettingsMenu } from "./settings-menu";

const { Player: FullscreenPlayer } = createPlayer({
  features: [fullscreenFeature],
});
const { Player: AudioMenuPlayer } = createPlayer({
  features: [playbackRateFeature],
});

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(20, 20, 36, 36),
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test.each(["click", "keyboard"])(
  "executes a menu action once via %s and restores focus",
  async (activation) => {
    const toggle = vi.fn();
    render(
      <VideoPlayer>
        <Container>
          <DropdownMenu>
            <DropdownMenuTrigger>Settings</DropdownMenuTrigger>
            <DropdownMenuContent>
              <MenuItem onClick={toggle}>Fit to viewer</MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Container>
      </VideoPlayer>,
    );
    const trigger = screen.getByRole("button", { name: "Settings" });
    expect(screen.queryByRole("menuitem")).toBeNull();
    fireEvent.click(trigger);
    const item = await screen.findByRole("menuitem", { name: "Fit to viewer" });
    if (activation === "keyboard") fireEvent.keyDown(item, { key: "Enter" });
    else fireEvent.click(item);
    expect(toggle).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  },
);

test.each(["click", "keyboard"])(
  "invokes the native fullscreen action once via %s",
  async (activation) => {
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "requestFullscreen",
    );
    const enabled = Object.getOwnPropertyDescriptor(
      document,
      "fullscreenEnabled",
    );
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });

    Object.defineProperty(document, "fullscreenEnabled", {
      configurable: true,
      value: true,
    });
    try {
      render(
        <FullscreenPlayer>
          <Container>
            <Video src="/fixture.mp4" />
            <DropdownMenu>
              <DropdownMenuTrigger>Settings</DropdownMenuTrigger>
              <DropdownMenuContent>
                <FullscreenMenuItem />
              </DropdownMenuContent>
            </DropdownMenu>
          </Container>
        </FullscreenPlayer>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Settings" }));
      const item = await screen.findByRole("menuitem", {
        name: "Enter fullscreen",
      });
      const nativeClick =
        activation !== "keyboard" || fireEvent.keyDown(item, { key: "Enter" });
      if (nativeClick) fireEvent.click(item);
      expect(requestFullscreen).toHaveBeenCalledOnce();
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    } finally {
      cleanup();
      if (original)
        Object.defineProperty(
          HTMLElement.prototype,
          "requestFullscreen",
          original,
        );
      else Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
      if (enabled)
        Object.defineProperty(document, "fullscreenEnabled", enabled);
      else Reflect.deleteProperty(document, "fullscreenEnabled");
    }
  },
);

test("changes audio speed through Settings without video-only options", async () => {
  const { container } = render(
    <AudioMenuPlayer>
      <Container>
        <Audio src="/fixture.mp3" />
        <SettingsMenu media="audio" />
      </Container>
    </AudioMenuPlayer>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: /Speed/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: /1\.5/ }));
  expect(container.querySelector("audio")?.playbackRate).toBe(1.5);
  expect(
    screen.queryByRole("menuitem", { name: /Quality|Captions|Audio tracks/ }),
  ).toBeNull();
});
