// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { VidstackVideoMenus } from "./vidstack-video-menus";
import { VidstackVideoLayout } from "./vidstack-video-layout";
import type { ComponentProps, ReactNode } from "react";
import type { DefaultVideoLayoutSlots } from "@vidstack/react/player/layouts/default";

const state = vi.hoisted(() => ({
  small: true,
  fullscreen: false,
  pictureInPicture: false,
  canPictureInPicture: false,
  canAirPlay: false,
  canGoogleCast: false,
  width: 1280,
  height: 720,
}));

vi.mock("@vidstack/react", () => ({
  useMediaState: (key: keyof typeof state) => state[key],
  useMediaPlayer: () => null,
  Menu: {
    Root: ({ children }: { children: ReactNode }) => (
      <section>{children}</section>
    ),
    Button: (props: ComponentProps<"button">) => <button {...props} />,
    Items: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  },
  Tooltip: {
    Root: ({ children }: { children: ReactNode }) => children,
    Trigger: ({ children }: { children: ReactNode }) => children,
    Content: () => null,
  },
  FullscreenButton: (props: ComponentProps<"button">) => <button {...props} />,
  PIPButton: (props: ComponentProps<"button">) => <button {...props} />,
  AirPlayButton: (props: ComponentProps<"button">) => <button {...props} />,
  GoogleCastButton: (props: ComponentProps<"button">) => <button {...props} />,
}));

vi.mock("@vidstack/react/player/layouts/default", () => ({
  useDefaultLayoutContext: () => ({ isSmallLayout: state.small }),
  DefaultMenuButton: ({ label }: { label: string }) => <h2>{label}</h2>,
  defaultLayoutIcons: {},
  DefaultVolumePopup: () => <button aria-label="Mute">Mute</button>,
  DefaultVideoLayout: ({ slots }: { slots: DefaultVideoLayoutSlots }) => {
    const active = state.small ? { ...slots, ...slots.smallLayout } : slots;
    return (
      <>
        <div role="toolbar">
          {state.small && active.topControlsGroupStart}
          {active.beforeSettingsMenu}
          <button>Settings</button>
          {active.beforeFullscreenButton}
        </div>
        {active.settingsMenuItemsStart}
      </>
    );
  },
}));

beforeEach(() => {
  Object.assign(state, {
    small: true,
    fullscreen: false,
    pictureInPicture: false,
    canPictureInPicture: false,
    canAirPlay: false,
    canGoogleCast: false,
    width: 1280,
    height: 720,
  });
});
afterEach(cleanup);

test.each([true, false])(
  "sizing controls remain actionable on the toolbar (compact: %s)",
  (small) => {
    state.small = small;
    const zoom = vi.fn();
    const theater = vi.fn();
    const view = render(
      <VidstackVideoLayout
        zoomFill={false}
        naturalWidth={640}
        naturalHeight={480}
        isTheater={false}
        activeTheme="dark"
        onZoomToggle={zoom}
        onTheaterToggle={theater}
      />,
    );
    const toolbar = within(screen.getByRole("toolbar"));
    fireEvent.click(toolbar.getByRole("button", { name: "Fit to viewer" }));
    fireEvent.click(
      toolbar.getByRole("button", { name: "Enter theater mode" }),
    );
    expect(zoom).toHaveBeenCalledOnce();
    expect(theater).toHaveBeenCalledOnce();
    expect(
      screen.getAllByRole("button", { name: "Fit to viewer" }),
    ).toHaveLength(1);
    view.rerender(
      <VidstackVideoLayout
        zoomFill
        naturalWidth={640}
        naturalHeight={480}
        isTheater
        activeTheme="dark"
        onZoomToggle={zoom}
        onTheaterToggle={theater}
      />,
    );
    expect(
      toolbar.getByRole("button", { name: "Use natural size" }),
    ).toBeTruthy();
    expect(
      toolbar.getByRole("button", { name: "Exit theater mode" }),
    ).toBeTruthy();
    if (small)
      expect(toolbar.getByRole("button", { name: "Mute" })).toBeTruthy();
    expect(screen.queryByText("Sound")).toBeNull();
    expect(screen.queryByText("Audio")).toBeNull();
  },
);

test("keeps casting and picture-in-picture in Settings only when supported", () => {
  const view = render(<VidstackVideoMenus />);
  expect(screen.queryByText("Casting")).toBeNull();
  expect(screen.queryByText("Enter picture-in-picture")).toBeNull();
  state.canGoogleCast = true;
  state.canPictureInPicture = true;
  view.rerender(<VidstackVideoMenus />);
  expect(screen.getByRole("button", { name: "Google Cast" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Enter picture-in-picture" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "AirPlay" })).toBeNull();
});

test("desktop retains casting in Settings without a duplicate sizing submenu", () => {
  state.small = false;
  state.canAirPlay = true;
  render(<VidstackVideoMenus />);
  expect(screen.queryByText("Sizing")).toBeNull();
  expect(screen.getByRole("button", { name: "AirPlay" })).toBeTruthy();
});

test("sizing menu items describe the next action when their state changes", () => {
  state.canPictureInPicture = true;
  const view = render(<VidstackVideoMenus />);
  expect(screen.getByRole("button", { name: "Enter fullscreen" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Enter picture-in-picture" }),
  ).toBeTruthy();
  state.fullscreen = true;
  state.pictureInPicture = true;
  view.rerender(<VidstackVideoMenus />);
  expect(screen.getByRole("button", { name: "Exit fullscreen" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Exit picture-in-picture" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Enter fullscreen" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Enter picture-in-picture" }),
  ).toBeNull();
});
