// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { VideoControls } from "../controls";
import { AudioControls } from "../../audio/controls";
import { ControlsRow as AudioControlsRow } from "../../audio/shared/controls";
import { ControlsRow as VideoControlsRow } from "./controls";
import type { ComponentProps, ReactNode } from "react";

vi.mock("@videojs/react", () => ({
  Controls: {
    Root: ({ children }: { children: ReactNode }) => children,
    Group: ({ children, ...props }: ComponentProps<"div">) => (
      <div {...props}>{children}</div>
    ),
    Content: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  },
  BufferingIndicator: ({ children }: { children: ReactNode }) => children,
  Tooltip: {
    Provider: ({ children }: { children: ReactNode }) => children,
  },
  Time: {
    Group: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    Value: () => <span>Time</span>,
    Separator: () => <span>/</span>,
  },
}));
vi.mock("./play-button", () => ({ PlayButton: () => <button>Play</button> }));
vi.mock("./volume-popover", () => ({
  VolumePopover: () => <button>Volume</button>,
}));
vi.mock("../../audio/shared/play-button", () => ({
  PlayButton: () => <button>Play</button>,
}));
vi.mock("../../audio/shared/volume-popover", () => ({
  VolumePopover: () => <button>Volume</button>,
}));
vi.mock("../../audio/shared/time-slider", () => ({
  TimeSlider: () => <div>Seek bar</div>,
}));
vi.mock("../../audio/shared/seek-button", () => ({
  SeekButton: ({ seconds }: { seconds: number }) => (
    <button>{seconds < 0 ? "Rewind 10 seconds" : "Forward 10 seconds"}</button>
  ),
}));
vi.mock("./seek-button", () => ({ SeekButton: () => null }));
vi.mock("./screen-controls", () => ({
  ScreenMenuItems: ({ fullscreenButton }: { fullscreenButton?: ReactNode }) => (
    <>
      <button role="menuitem">Cast</button>
      {fullscreenButton ?? <button role="menuitem">Fullscreen</button>}
    </>
  ),
}));
vi.mock("./settings-menu", () => ({
  SettingsMenu: ({ children }: { children: ReactNode }) => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(!open)}>Settings</button>
        {open && <div role="menu">{children}</div>}
      </>
    );
  },
}));
vi.mock("./video-controls", () => ({
  VideoControlsContent: ({
    menu,
    viewControls,
    quickActions,
  }: {
    menu?: ReactNode;
    viewControls?: ReactNode;
    quickActions?: ReactNode;
  }) => (
    <div role="toolbar">
      {quickActions}
      {viewControls}
      {menu}
    </div>
  ),
}));
afterEach(cleanup);

test("separates narrow audio playback from inline playback and keeps bottom actions outside both", () => {
  const { container } = render(
    <AudioControls
      center
      quickActions={<button>Quick actions</button>}
      actions={<button>Theater</button>}
      menu={<button>Settings</button>}
    />,
  );
  for (const [selector, labels] of [
    [
      "[data-audio-playback-controls]",
      ["Rewind 10 seconds", "Play", "Forward 10 seconds"],
    ],
    [
      "[data-audio-inline-playback-controls]",
      ["Play", "Rewind 10 seconds", "Forward 10 seconds"],
    ],
  ] as const) {
    const playback = container.querySelector<HTMLElement>(selector)!;
    expect(
      within(playback)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(labels);
    for (const name of ["Volume", "Quick actions", "Theater", "Settings"])
      expect(playback.contains(screen.getByRole("button", { name }))).toBe(
        false,
      );
  }
  expect(screen.getByText("Seek bar")).toBeTruthy();
});

test("puts sizing and screen actions in overflow while keeping theater and quick actions visible", () => {
  render(
    <VideoControls
      viewControls={<button>Theater</button>}
      quickActions={<button>Quick actions</button>}
      overflowControls={<button role="menuitem">Fit to viewer</button>}
    />,
  );
  expect(
    screen.getByRole("button", { name: "Theater" }).closest('[role="menu"]'),
  ).toBeNull();
  expect(screen.getByRole("button", { name: "Quick actions" })).toBeTruthy();
  expect(screen.queryByRole("menuitem")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  const menu = screen.getByRole("menu");
  for (const name of ["Fit to viewer", "Cast", "Fullscreen"])
    expect(menu.contains(screen.getByRole("menuitem", { name }))).toBe(true);
  expect(
    screen.getByRole("button", { name: "Theater" }).closest('[role="menu"]'),
  ).toBeNull();
});

test.each(["video", "audio"])(
  "%s keeps volume outside and ends its toolbar with Quick actions, Theater, Settings",
  (kind) => {
    const common = {
      quickActions: <button>Quick actions</button>,
      menu: <button>Settings</button>,
    };
    render(
      kind === "video" ? (
        <VideoControlsRow {...common} viewControls={<button>Theater</button>} />
      ) : (
        <AudioControlsRow
          {...common}
          audio
          actions={<button>Theater</button>}
        />
      ),
    );
    const labels = screen
      .getAllByRole("button")
      .map((button) => button.textContent);
    expect(labels).toContain("Volume");
    expect(labels.slice(-3)).toEqual(["Quick actions", "Theater", "Settings"]);
  },
);
