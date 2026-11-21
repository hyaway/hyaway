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
  Menu,
  createPlayer,
  fullscreenFeature,
  playbackRateFeature,
} from "@videojs/react";
import { Audio } from "@videojs/react/audio";
import { Video, VideoPlayer } from "@videojs/react/video";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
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
  vi.unstubAllGlobals();
});

test("executes a menu action once and restores focus when the menu closes", async () => {
  const toggle = vi.fn();
  render(
    <VideoPlayer>
      <Container>
        <Menu.Root>
          <Menu.Trigger>Settings</Menu.Trigger>
          <Menu.Popup style={{ display: "block" }}>
            <Menu.Content>
              <MenuItem onClick={toggle}>Fit to viewer</MenuItem>
            </Menu.Content>
          </Menu.Popup>
        </Menu.Root>
      </Container>
    </VideoPlayer>,
  );
  const trigger = screen.getByRole("button", { name: "Settings" });
  expect(screen.queryByRole("menuitem")).toBeNull();
  fireEvent.click(trigger);
  const item = await screen.findByRole("menuitem", { name: "Fit to viewer" });
  fireEvent.click(item);
  expect(toggle).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(document.activeElement).toBe(trigger);
});

test("invokes the native fullscreen action once from overflow", async () => {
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
          <Menu.Root>
            <Menu.Trigger>Settings</Menu.Trigger>
            <Menu.Popup style={{ display: "block" }}>
              <Menu.Content>
                <FullscreenMenuItem />
              </Menu.Content>
            </Menu.Popup>
          </Menu.Root>
        </Container>
      </FullscreenPlayer>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Enter fullscreen" }),
    );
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
    if (enabled) Object.defineProperty(document, "fullscreenEnabled", enabled);
    else Reflect.deleteProperty(document, "fullscreenEnabled");
  }
});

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
  const popup = container.querySelector<HTMLElement>(
    '[data-slot="media-menu-content"]',
  );
  if (!popup) throw new Error("Settings popup did not mount");
  popup.style.display = "block";
  fireEvent.click(await screen.findByRole("menuitem", { name: /Speed/ }));
  fireEvent.click(await screen.findByRole("menuitemradio", { name: /1\.5/ }));
  expect(container.querySelector("audio")?.playbackRate).toBe(1.5);
  expect(
    screen.queryByRole("menuitem", { name: /Quality|Captions|Audio tracks/ }),
  ).toBeNull();
});
