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
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ThumbnailGalleryDisplaySettings } from "./thumbnail-gallery-display-settings";
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import {
  useThumbnailActionButtons,
  useThumbnailInteractionSettingsActions,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";

vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/settings/thumbnail-action-configuration-editor", () => ({
  ThumbnailRatingActionEditor: () => <div>Rating configuration</div>,
  ThumbnailTagActionEditor: () => <div>Tag configuration</div>,
}));

beforeEach(() => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => {
    actions.reset();
    interactions.reset();
  });
});
afterEach(cleanup);

test("uses the same action choices for primary activation and independent buttons", async () => {
  render(<ThumbnailGalleryDisplaySettings idPrefix="page-" />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  expect(
    screen.getByText(/Review filmstrips always open the file/),
  ).toBeTruthy();
  expect(screen.queryByRole("combobox", { name: "Profile" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  expect(
    screen.queryByRole("switch", { name: "Show context menu on right-click" }),
  ).toBeNull();

  const primary = screen.getByRole("combobox", { name: "Primary action" });
  fireEvent.click(primary);
  expect(await screen.findByRole("option", { name: "No action" })).toBeTruthy();
  const menuOption = await screen.findByRole("option", {
    name: "Open context menu",
  });
  expect(
    menuOption.querySelector("svg")?.classList.contains("tabler-icon-list"),
  ).toBe(true);
  fireEvent.pointerDown(menuOption, { pointerType: "mouse", button: 0 });
  fireEvent.click(menuOption);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  expect(document.getElementById("page-thumbnail-action-primary")).toBeTruthy();

  fireEvent.click(
    screen.getByRole("combobox", { name: "Secondary action (right-click)" }),
  );
  const noAction = await screen.findByRole("option", {
    name: "Browser context menu",
  });
  expect(
    noAction.querySelector("svg")?.classList.contains("tabler-icon-browser"),
  ).toBe(true);
  expect(screen.queryByRole("option", { name: "No action" })).toBeNull();
  fireEvent.pointerDown(noAction, { pointerType: "mouse", button: 0 });
  fireEvent.click(noAction);
  expect(renderHook(useThumbnailSecondaryAction).result.current).toEqual({
    type: "none",
  });
  expect(
    screen.getByRole("combobox", { name: "Secondary action (right-click)" })
      .textContent,
  ).toContain("Browser context menu");

  fireEvent.click(screen.getByRole("button", { name: "Add action button" }));
  fireEvent.click(screen.getByRole("button", { name: "Add action button" }));
  const before = renderHook(useThumbnailActionButtons).result.current;
  expect(before).toHaveLength(2);
  fireEvent.click(screen.getByRole("combobox", { name: "Button 1 action" }));
  const openOption = await screen.findByRole("option", { name: "Open file" });
  fireEvent.pointerDown(openOption, { pointerType: "mouse", button: 0 });
  fireEvent.click(openOption);
  const edited = renderHook(useThumbnailActionButtons).result.current;
  expect(edited[0]).toEqual({
    id: before[0].id,
    action: { type: "open" },
  });
  expect(edited[1]).toEqual(before[1]);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  fireEvent.click(screen.getByRole("button", { name: "Remove button 1" }));
  expect(renderHook(useThumbnailActionButtons).result.current).toEqual([
    before[1],
  ]);
  expect(screen.queryByText("Change ratings from thumbnail")).toBeNull();
});

test("keeps hover zoom configurable while thumbnail buttons are shown", () => {
  render(<ThumbnailGalleryDisplaySettings openMultiple />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  fireEvent.click(screen.getByRole("button", { name: "Animation" }));

  const zoom = screen.getByRole("switch", { name: "Hover zoom" });
  expect(zoom.getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Add action button" }));

  expect(zoom.getAttribute("aria-checked")).toBe("true");
  expect(zoom.hasAttribute("data-disabled")).toBe(false);
  expect(screen.getByText("Hover zoom duration")).toBeTruthy();

  fireEvent.click(zoom);
  expect(zoom.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: "Remove button 1" }));
  expect(zoom.getAttribute("aria-checked")).toBe("false");
});

test("selects context-menu commands and Ratings through the same structured picker", async () => {
  render(<ThumbnailGalleryDisplaySettings />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  const primary = screen.getByRole("combobox", { name: "Primary action" });
  fireEvent.click(primary);
  const archive = await screen.findByRole("option", {
    name: "Archive / Unarchive",
  });
  expect(screen.queryByRole("option", { name: "Archive" })).toBeNull();
  expect(screen.queryByRole("option", { name: "Unarchive" })).toBeNull();
  expect(screen.getByRole("option", { name: "Trash / Undelete" })).toBeTruthy();
  expect(screen.queryByRole("option", { name: "Undelete" })).toBeNull();
  fireEvent.pointerDown(archive, { pointerType: "mouse", button: 0 });
  fireEvent.click(archive);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "archive",
  });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  fireEvent.click(primary);
  const ratings = await screen.findByRole("option", { name: "Ratings" });
  fireEvent.pointerDown(ratings, { pointerType: "mouse", button: 0 });
  fireEvent.click(ratings);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "ratings",
  });
});

test("opens the parameter editor for the selected action", async () => {
  render(<ThumbnailGalleryDisplaySettings />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Primary action" }));
  const option = await screen.findByRole("option", { name: "Rating action" });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  expect(await screen.findByText("Rating configuration")).toBeTruthy();
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "rating",
  });
});
