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
  useThumbnailInteractionSettingsActions,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";

vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
beforeEach(() => {
  const gallery = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => {
    gallery.reset();
    interactions.reset();
  });
});
afterEach(cleanup);

test("configures the fixed primary and secondary actions with only navigation/menu choices", async () => {
  render(<ThumbnailGalleryDisplaySettings idPrefix="page-" />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  expect(
    screen.queryByRole("button", { name: "Add action button" }),
  ).toBeNull();
  expect(
    screen.queryByRole("switch", { name: "Show context menu on right-click" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("combobox", { name: "Primary action" }));
  await screen.findByRole("option", { name: "No action" });
  expect(
    screen.getAllByRole("option").map((option) => option.textContent),
  ).toEqual(["No action", "Open file", "Open context menu"]);
  const menu = screen.getByRole("option", { name: "Open context menu" });
  fireEvent.pointerDown(menu, { pointerType: "mouse", button: 0 });
  fireEvent.click(menu);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  fireEvent.click(
    screen.getByRole("combobox", { name: "Secondary action (right-click)" }),
  );
  const native = await screen.findByRole("option", {
    name: "Browser context menu",
  });
  expect(
    native.querySelector("svg")?.classList.contains("tabler-icon-browser"),
  ).toBe(true);
  fireEvent.pointerDown(native, { pointerType: "mouse", button: 0 });
  fireEvent.click(native);
  expect(renderHook(useThumbnailSecondaryAction).result.current).toEqual({
    type: "none",
  });
});
