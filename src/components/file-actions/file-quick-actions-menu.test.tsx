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
import { IconArchive } from "@tabler/icons-react";
import { afterEach, expect, test, vi } from "vitest";
import { ContextMenuContent } from "@/components/ui-primitives/context-menu";
import { FileQuickActionsMenu } from "./file-quick-actions-menu";
import type * as VideoJS from "@videojs/react";

const execute = vi.fn();
vi.mock("@/components/ui-primitives/context-menu", { spy: true });
const player = vi.hoisted(() => ({
  release: vi.fn(),
  requestControlsLock: vi.fn<() => () => void>(),
}));
vi.mock("@videojs/react", async (original) => ({
  ...(await original<typeof VideoJS>()),
  selectControls: (state: unknown) => state,
  usePlayer: () => ({
    requestControlsLock: () => {
      player.requestControlsLock();
      return player.release;
    },
  }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("./file-action-executor", () => ({
  useFileItemActions: () => ({
    getCommand: () => ({
      id: "archive",
      label: "Archive",
      icon: IconArchive,
      onClick: execute,
    }),
  }),
}));
vi.mock("./file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => null,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("keeps the player quick actions menu open on release and executes a selected action", async () => {
  render(
    <FileQuickActionsMenu
      data={{
        file_id: 42,
        hash: "a".repeat(64),
        mime: "video/mp4",
        ext: "mp4",
        filetype_human: "Video",
      }}
      buttons={[{ id: "archive", action: { type: "archive" } }]}
      variant="player"
    />,
  );
  await act(async () => {
    await import("./file-quick-actions-player-tooltip");
  });
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  expect(trigger.hasAttribute("title")).toBe(false);
  fireEvent.mouseDown(trigger, { button: 0 });
  await screen.findByRole("menuitem", { name: "Archive" });
  fireEvent.pointerUp(trigger);
  fireEvent.mouseUp(trigger, { button: 0 });
  expect(screen.getByRole("menuitem", { name: "Archive" })).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
  expect(execute).toHaveBeenCalledOnce();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

test("suspends player control auto-hide while open and restores it on close or unmount", async () => {
  const { unmount } = render(
    <FileQuickActionsMenu
      data={{
        file_id: 42,
        hash: "a".repeat(64),
        mime: "video/mp4",
        ext: "mp4",
        filetype_human: "Video",
      }}
      buttons={[{ id: "archive", action: { type: "archive" } }]}
      variant="player"
    />,
  );
  await act(async () => {
    await import("./file-quick-actions-player-tooltip");
  });
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  expect(player.requestControlsLock).not.toHaveBeenCalled();
  fireEvent.click(trigger);
  const archive = await screen.findByRole("menuitem", { name: "Archive" });
  expect(player.requestControlsLock).toHaveBeenCalledOnce();
  expect(player.release).not.toHaveBeenCalled();
  fireEvent.click(archive);
  expect(player.release).toHaveBeenCalledOnce();
  fireEvent.click(trigger);
  await screen.findByRole("menuitem", { name: "Archive" });
  expect(player.requestControlsLock).toHaveBeenCalledTimes(2);
  unmount();
  expect(player.release).toHaveBeenCalledTimes(2);
});

test("keeps muted toolbar and portal menu interactions out of image gestures", async () => {
  const pointerDown = vi.fn();
  const pointerUp = vi.fn();
  const click = vi.fn();
  const doubleClick = vi.fn();
  render(
    <div
      onPointerDown={pointerDown}
      onPointerUp={pointerUp}
      onClick={click}
      onDoubleClick={doubleClick}
    >
      <FileQuickActionsMenu
        data={{
          file_id: 42,
          hash: "a".repeat(64),
          mime: "image/png",
          ext: "png",
          filetype_human: "PNG",
        }}
        buttons={[{ id: "archive", action: { type: "archive" } }]}
        variant="muted"
        className="bg-card/60"
      />
    </div>,
  );
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  expect(trigger.classList.contains("bg-card/60")).toBe(true);
  expect(trigger.classList.contains("border-0")).toBe(true);
  fireEvent.pointerDown(trigger);
  fireEvent.pointerUp(trigger);
  fireEvent.click(trigger);
  const archive = await screen.findByRole("menuitem", { name: "Archive" });
  fireEvent.pointerDown(archive);
  fireEvent.pointerUp(archive);
  fireEvent.doubleClick(archive);
  fireEvent.click(archive);
  expect(execute).toHaveBeenCalledOnce();
  for (const gesture of [pointerDown, pointerUp, click, doubleClick]) {
    expect(gesture).not.toHaveBeenCalled();
  }
});

test("anchors the player popup above the seek target across layout changes", () => {
  let anchorTop = 120;
  let timelineTop = 100;
  const bounds = vi
    .spyOn(HTMLElement.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains("media-time-slider"))
        return new DOMRect(0, timelineTop, 300, anchorTop - timelineTop);
      return new DOMRect(0, anchorTop, 36, 36);
    });
  try {
    render(
      <div className="media-skin">
        <div className="media-time-slider" />
        <FileQuickActionsMenu
          data={{
            file_id: 42,
            hash: "a".repeat(64),
            mime: "video/mp4",
            ext: "mp4",
            filetype_human: "Video",
          }}
          buttons={[{ id: "archive", action: { type: "archive" } }]}
          variant="player"
        />
      </div>,
    );
    const props = vi.mocked(ContextMenuContent).mock.calls.at(-1)?.[0];
    const offset = props?.sideOffset;
    if (typeof offset !== "function")
      throw new Error("Player menu needs a timeline-aware offset");
    const dimensions = {
      side: "top",
      align: "center",
      anchor: { width: 36, height: 36 },
      positioner: { width: 180, height: 100 },
    } as const;
    expect(anchorTop - offset(dimensions)).toBe(timelineTop - 4);
    anchorTop = 435;
    timelineTop = 400;
    expect(anchorTop - offset(dimensions)).toBe(timelineTop - 4);
  } finally {
    bounds.mockRestore();
  }
});
