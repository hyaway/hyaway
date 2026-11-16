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
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ThumbnailGalleryDisplaySettings } from "./thumbnail-gallery-display-settings";
import { QuickActionsSettings } from "./quick-actions-settings";
import {
  useGalleryQuickActionsDisplayMode,
  useGallerySettingsActions,
} from "@/stores/gallery-settings-store";
import {
  useThumbnailInteractionSettingsActions,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";

vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/settings/file-action-configuration-editor", () => ({
  FileRatingActionEditor: () => <div>Rating configuration</div>,
  FileTagActionEditor: () => <div>Tag configuration</div>,
}));

beforeEach(() => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quickActions = renderHook(useQuickActions).result.current;
  act(() => {
    actions.reset();
    interactions.reset();
    quickActions.reset();
  });
});
afterEach(cleanup);

function Settings({
  openMultiple = false,
  idPrefix = "",
}: {
  openMultiple?: boolean;
  idPrefix?: string;
}) {
  return (
    <>
      <ThumbnailGalleryDisplaySettings
        openMultiple={openMultiple}
        idPrefix={idPrefix}
      />
      <QuickActionsSettings idPrefix={idPrefix} />
    </>
  );
}

async function addQuickAction(name: string) {
  fireEvent.click(screen.getByRole("combobox", { name: "Add quick action" }));
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
}

test("adds only the chosen action and resets the add picker for repeated selections", async () => {
  render(<QuickActionsSettings />);
  const picker = screen.getByRole("combobox", { name: "Add quick action" });
  expect(picker.textContent).toContain("Add quick action");
  expect(picker.querySelector(".tabler-icon-bolt")).not.toBeNull();
  fireEvent.click(picker);
  expect(await screen.findByRole("listbox")).toBeTruthy();
  expect(renderHook(useQuickActionButtons).result.current).toEqual([]);
  fireEvent.keyDown(picker, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(renderHook(useQuickActionButtons).result.current).toEqual([]);
  for (const count of [1, 2]) {
    await addQuickAction("Download");
    const buttons = renderHook(useQuickActionButtons).result.current;
    expect(buttons.map(({ action }) => action)).toEqual(
      Array.from({ length: count }, () => ({ type: "download" })),
    );
    expect(new Set(buttons.map(({ id }) => id)).size).toBe(count);
    expect(picker.textContent).toContain("Add quick action");
    expect(picker.querySelector(".tabler-icon-bolt")).not.toBeNull();
  }
});

test("offers and persists thumbnail display modes independently of shared quick actions settings", async () => {
  render(<QuickActionsSettings idPrefix="quick-" />);
  expect(
    screen.queryByRole("switch", { name: "Combine quick actions" }),
  ).toBeNull();
  expect(
    screen.queryByRole("combobox", { name: "Quick actions display" }),
  ).toBeNull();
  render(<ThumbnailGalleryDisplaySettings idPrefix="thumbnail-" />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  expect(
    screen.queryByRole("combobox", { name: "Quick actions display" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Thumbnails" }));
  expect(
    screen.getByRole("switch", { name: "Show footer strip" }),
  ).toBeTruthy();
  const display = screen.getByRole("combobox", {
    name: "Quick actions display",
  });
  expect(display.textContent).toContain("Overlay");
  expect(renderHook(useGalleryQuickActionsDisplayMode).result.current).toBe(
    "footer-overlay",
  );
  const displayModes = [
    ["Overlay", "footer-overlay"],
    ["Overlay (combined)", "footer-overlay-combined"],
    ["Button (combined)", "button-combined"],
    ["Footer", "footer-below"],
    ["Footer (combined)", "footer-below-combined"],
    ["Footer strip (combined)", "footer-strip-combined"],
    ["Hidden", "hidden"],
  ];
  for (const [label, mode] of displayModes) {
    fireEvent.click(display);
    const option = await screen.findByRole("option", { name: label });
    expect(
      screen.getAllByRole("option").map((entry) => entry.textContent),
    ).toEqual(displayModes.map(([entryLabel]) => entryLabel));
    fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
    fireEvent.click(option);
    expect(renderHook(useGalleryQuickActionsDisplayMode).result.current).toBe(
      mode,
    );
    expect(
      JSON.parse(localStorage.getItem("hyaway-gallery-settings") ?? "{}").state
        .quickActionsDisplayMode,
    ).toBe(mode);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  }
});

test("offers and persists quick-actions menus for both click bindings", async () => {
  render(<Settings idPrefix="page-" />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  for (const [label, useBinding] of [
    ["Primary action", useThumbnailPrimaryAction],
    ["Secondary action (right-click)", useThumbnailSecondaryAction],
  ] as const) {
    fireEvent.click(screen.getByRole("combobox", { name: label }));
    const option = await screen.findByRole("option", {
      name: "Open quick actions",
    });
    fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
    fireEvent.click(option);
    expect(renderHook(useBinding).result.current).toEqual({
      type: "quickActions",
    });
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  }
  expect(
    JSON.parse(
      localStorage.getItem("hyaway-thumbnail-interaction-settings") ?? "{}",
    ).state.profiles.default.bindings,
  ).toEqual({
    primary: { type: "quickActions" },
    secondary: { type: "quickActions" },
  });
});

test("keeps click behavior separate from ordered quick actions", async () => {
  render(<Settings idPrefix="page-" />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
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

  await addQuickAction("Archive / Unarchive");
  await addQuickAction("Archive / Unarchive");
  const before = renderHook(useQuickActionButtons).result.current;
  expect(before).toHaveLength(2);
  fireEvent.click(screen.getByRole("combobox", { name: "Quick action 1" }));
  expect(screen.queryByRole("option", { name: "No action" })).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Open context menu" }),
  ).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Open quick actions" }),
  ).toBeNull();
  const openOption = await screen.findByRole("option", { name: "Open file" });
  fireEvent.pointerDown(openOption, { pointerType: "mouse", button: 0 });
  fireEvent.click(openOption);
  const edited = renderHook(useQuickActionButtons).result.current;
  expect(edited[0]).toEqual({
    id: before[0].id,
    action: { type: "open" },
  });
  expect(edited[1]).toEqual(before[1]);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(renderHook(useQuickActionButtons).result.current).toEqual([before[1]]);
  expect(screen.queryByText("Change ratings from thumbnail")).toBeNull();
});

test("keeps Interaction last and quick-action editing outside thumbnail settings", async () => {
  render(
    <>
      <div data-testid="dedicated">
        <QuickActionsSettings idPrefix="dedicated-" />
      </div>
      <div data-testid="thumbnail">
        <ThumbnailGalleryDisplaySettings idPrefix="gallery-" />
      </div>
    </>,
  );
  const dedicated = within(screen.getByTestId("dedicated"));
  const thumbnail = within(screen.getByTestId("thumbnail"));
  fireEvent.click(thumbnail.getByRole("button", { name: "Interaction" }));
  await addQuickAction("Archive / Unarchive");
  const dedicatedPicker = dedicated.getByRole("combobox", {
    name: "Quick action 1",
  });
  expect(
    thumbnail.queryByRole("combobox", { name: "Quick action 1" }),
  ).toBeNull();
  expect(
    thumbnail.queryByRole("combobox", { name: "Add quick action" }),
  ).toBeNull();
  expect(
    thumbnail
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Layout",
    "Spacing",
    "Thumbnails",
    "Thumbnail image loading",
    "Animation",
    "Tags sidebar",
    "Interaction",
    "Click behavior",
  ]);
  fireEvent.click(dedicatedPicker);
  const option = await screen.findByRole("option", { name: "Download" });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  expect(dedicatedPicker.textContent).toContain("Download");
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "open",
  });
  fireEvent.click(
    dedicated.getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(
    thumbnail.queryByRole("combobox", { name: "Quick action 1" }),
  ).toBeNull();
});

test("keeps hover zoom configurable while thumbnail buttons are shown", async () => {
  render(<Settings openMultiple />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  fireEvent.click(screen.getByRole("button", { name: "Animation" }));

  const zoom = screen.getByRole("switch", { name: "Hover zoom" });
  expect(zoom.getAttribute("aria-checked")).toBe("true");
  await addQuickAction("Archive / Unarchive");

  expect(zoom.getAttribute("aria-checked")).toBe("true");
  expect(zoom.hasAttribute("data-disabled")).toBe(false);
  expect(screen.getByText("Hover zoom duration")).toBeTruthy();

  fireEvent.click(zoom);
  expect(zoom.getAttribute("aria-checked")).toBe("false");
  fireEvent.click(
    screen.getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(zoom.getAttribute("aria-checked")).toBe("false");
});

test("allows click menus but not menu and page utilities as quick actions", async () => {
  render(<Settings />);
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
  expect(
    screen.queryByRole("option", { name: "New review from here" }),
  ).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Add to review from here" }),
  ).toBeNull();
  fireEvent.pointerDown(archive, { pointerType: "mouse", button: 0 });
  fireEvent.click(archive);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "archive",
  });
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());

  const addPicker = screen.getByRole("combobox", {
    name: "Add quick action",
  });
  fireEvent.click(addPicker);
  expect(
    await screen.findByRole("option", { name: "Archive / Unarchive" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("option", { name: "Open context menu" }),
  ).toBeNull();
  expect(screen.queryByRole("option", { name: "Ratings" })).toBeNull();
  expect(screen.queryByRole("option", { name: "Clear API views" })).toBeNull();
  expect(
    screen.queryByRole("option", { name: "New review from here" }),
  ).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Add to review from here" }),
  ).toBeNull();

  fireEvent.click(addPicker);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  fireEvent.click(primary);
  const menuOption = await screen.findByRole("option", {
    name: "Open context menu",
  });
  fireEvent.pointerDown(menuOption, { pointerType: "mouse", button: 0 });
  fireEvent.click(menuOption);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
});

test("groups picker choices and hides groups without quick actions", async () => {
  render(<Settings />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  const primary = screen.getByRole("combobox", { name: "Primary action" });
  fireEvent.click(primary);

  const openGroup = await screen.findByRole("group", {
    name: "Open & download",
  });
  expect(
    within(openGroup).getByRole("option", { name: "Open file" }),
  ).toBeTruthy();
  expect(
    within(openGroup).getByRole("option", { name: "Download" }),
  ).toBeTruthy();
  expect(screen.getAllByRole("group")).toEqual([
    screen.getByRole("group", { name: "General" }),
    screen.getByRole("group", { name: "Ratings & tags" }),
    screen.getByRole("group", { name: "File management" }),
    openGroup,
  ]);
  expect(screen.queryByRole("group", { name: "Review" })).toBeNull();
  expect(screen.getAllByRole("option")).toHaveLength(15);
  expect(screen.getByRole("option", { name: "Pick rating" })).toBeTruthy();

  fireEvent.click(primary);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  const secondary = screen.getByRole("combobox", {
    name: "Secondary action (right-click)",
  });
  fireEvent.click(secondary);
  expect(
    await screen.findByRole("option", { name: "Browser context menu" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("option", { name: "New review from here" }),
  ).toBeNull();
  expect(
    screen.queryByRole("option", { name: "Add to review from here" }),
  ).toBeNull();
  fireEvent.click(secondary);
  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  fireEvent.click(screen.getByRole("combobox", { name: "Add quick action" }));
  expect(
    await screen.findByRole("group", { name: "Ratings & tags" }),
  ).toBeTruthy();
  expect(screen.queryByRole("group", { name: "General" })).toBeNull();
  expect(screen.queryByRole("group", { name: "Review" })).toBeNull();
  expect(screen.getAllByRole("group")).toEqual([
    screen.getByRole("group", { name: "Ratings & tags" }),
    screen.getByRole("group", { name: "File management" }),
    screen.getByRole("group", { name: "Open & download" }),
  ]);
  expect(screen.getAllByRole("option")).toHaveLength(12);
});

test.each([
  ["Quick rate", "rating"],
  ["Pick rating", "ratingMenu"],
])("opens the parameter editor for %s", async (name, type) => {
  render(<ThumbnailGalleryDisplaySettings />);
  fireEvent.click(screen.getByRole("button", { name: "Interaction" }));
  fireEvent.click(screen.getByRole("combobox", { name: "Primary action" }));
  const option = await screen.findByRole("option", { name });
  fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
  fireEvent.click(option);
  expect(await screen.findByText("Rating configuration")).toBeTruthy();
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type,
  });
});
