// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { IconArchive } from "@tabler/icons-react";
import { afterEach, expect, test, vi } from "vitest";
import { FileQuickActionsMenu } from "./file-quick-actions-menu";

const execute = vi.fn();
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
        mime: "video/mp4",
        ext: "mp4",
        filetype_human: "Video",
      }}
      buttons={[{ id: "archive", action: { type: "archive" } }]}
      variant="vidstack"
    />,
  );
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  fireEvent.mouseDown(trigger, { button: 0 });
  await screen.findByRole("menuitem", { name: "Archive" });
  fireEvent.pointerUp(trigger);
  fireEvent.mouseUp(trigger, { button: 0 });
  expect(screen.getByRole("menuitem", { name: "Archive" })).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
  expect(execute).toHaveBeenCalledOnce();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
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
