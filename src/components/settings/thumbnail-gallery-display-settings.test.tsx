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
import {
  useDefaultGalleryHiddenStatuses,
  useGalleryFilterActions,
  useGalleryHiddenStatuses,
} from "@/stores/gallery-filter-store";
import {
  useGalleryEnableHoverZoom,
  useGalleryImageBackground,
  useGalleryQuickActionsDisplayMode,
  useGallerySettingsActions,
} from "@/stores/gallery-settings-store";
import {
  useFileViewerSettingsActions,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";
import {
  useThumbnailInteractionSettingsActions,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";
import {
  useTagsSettingsActions,
  useTagsSortMode,
} from "@/stores/tags-settings-store";
import { QuickActionsSettings } from "./quick-actions-settings";
import {
  GalleryBackgroundSettings,
  GalleryHoverSettings,
  TagsSidebarSettings,
  ThumbnailGalleryDisplaySettings,
} from "./thumbnail-gallery-display-settings";

vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/settings/file-action-configuration-editor", () => ({
  FileRatingActionEditor: () => <div>Rating configuration</div>,
  FileTagActionEditor: () => <div>Tag configuration</div>,
  FileTagSearchActionEditor: () => <div>Tag search configuration</div>,
}));

beforeEach(() => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quickActions = renderHook(useQuickActions).result.current;
  const tags = renderHook(useTagsSettingsActions).result.current;
  act(() => {
    actions.reset();
    interactions.reset();
    quickActions.reset();
    tags.reset();
  });
});
afterEach(cleanup);

test("filmstrip controls share gallery preferences and linked viewer background", () => {
  const viewer = renderHook(useFileViewerSettingsActions).result.current;
  const gallery = renderHook(useGallerySettingsActions).result.current;
  act(() => {
    viewer.reset();
    gallery.setImageBackground("solid");
    gallery.setLinkImageBackground(true);
    gallery.setEnableHoverZoom(true);
  });
  render(
    <>
      <GalleryBackgroundSettings />
      <GalleryHoverSettings idPrefix="filmstrip-" />
      <ThumbnailGalleryDisplaySettings idPrefix="gallery-" />
    </>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Checkerboard" }));
  expect(renderHook(useGalleryImageBackground).result.current).toBe(
    "checkerboard",
  );
  expect(renderHook(useImageBackground).result.current).toBe("checkerboard");
  fireEvent.click(screen.getByRole("switch", { name: "Hover zoom" }));
  expect(renderHook(useGalleryEnableHoverZoom).result.current).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Thumbnails" }));
  expect(
    screen
      .getAllByRole("button", { name: "Checkerboard" })
      .every((button) => button.getAttribute("aria-pressed") === "true"),
  ).toBe(true);
  expect(
    screen
      .getAllByRole("switch", { name: "Hover zoom" })
      .every((toggle) => toggle.getAttribute("aria-checked") === "false"),
  ).toBe(true);
  act(() => viewer.reset());
});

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

async function selectQuickAction(name: string, group?: string) {
  if (group) {
    fireEvent.click(await screen.findByRole("menuitem", { name: group }));
  }
  const option = await screen.findByRole("menuitemradio", { name });
  fireEvent.click(option);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
}

async function addQuickAction(name: string, group?: string) {
  fireEvent.click(screen.getByRole("button", { name: "Add quick action" }));
  await selectQuickAction(name, group);
}

test("shows configuration only for namespace searches, not tag browsing", async () => {
  render(<QuickActionsSettings />);
  await addQuickAction("Show file tags", "Ratings & tags");
  expect(screen.queryByText("Tag search configuration")).toBeNull();
  await addQuickAction("Search by namespace", "Ratings & tags");
  expect(
    renderHook(useQuickActionButtons).result.current.map(
      ({ action }) => action,
    ),
  ).toEqual([{ type: "showTags" }, { type: "tagSearch", combinator: "or" }]);
  expect(screen.getAllByText("Tag search configuration")).toHaveLength(1);
  const entries = within(
    screen.getByRole("list", { name: "Quick actions" }),
  ).getAllByRole("listitem");
  expect(entries).toHaveLength(2);
  expect(
    within(entries[0]).getByRole("button", { name: "Quick action 1" }),
  ).toBeTruthy();
  expect(within(entries[0]).queryByText("Tag search configuration")).toBeNull();
  expect(
    within(entries[1]).getByRole("button", { name: "Quick action 2" }),
  ).toBeTruthy();
  expect(within(entries[1]).getByText("Tag search configuration")).toBeTruthy();
});

test("adds only the chosen action and resets the add picker for repeated selections", async () => {
  render(<QuickActionsSettings />);
  const picker = screen.getByRole("button", { name: "Add quick action" });
  expect(picker.textContent).toContain("Add quick action");
  expect(picker.querySelector(".tabler-icon-bolt")).not.toBeNull();
  fireEvent.click(picker);
  expect(await screen.findByRole("menu")).toBeTruthy();
  expect(renderHook(useQuickActionButtons).result.current).toEqual([]);
  fireEvent.keyDown(picker, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(renderHook(useQuickActionButtons).result.current).toEqual([]);
  for (const count of [1, 2]) {
    await addQuickAction("Download", "Open & download");
    const buttons = renderHook(useQuickActionButtons).result.current;
    expect(buttons.map(({ action }) => action)).toEqual(
      Array.from({ length: count }, () => ({ type: "download" })),
    );
    expect(new Set(buttons.map(({ id }) => id)).size).toBe(count);
    expect(picker.textContent).toContain("Add quick action");
    expect(picker.querySelector(".tabler-icon-bolt")).not.toBeNull();
  }
});

test("labels quick actions and renumbers them after removal", async () => {
  render(<QuickActionsSettings idPrefix="quick-" />);
  await addQuickAction("Download", "Open & download");
  await addQuickAction("Open details", "Open & download");

  const entries = within(
    screen.getByRole("list", { name: "Quick actions" }),
  ).getAllByRole("listitem");
  for (const [index, entry] of entries.entries()) {
    const label = within(entry).getByText(`Quick action ${index + 1}`);
    const picker = within(entry).getByRole("button", {
      name: `Quick action ${index + 1}`,
    });
    expect(label.tagName).toBe("LABEL");
    expect(label.getAttribute("for")).toBe(picker.id);
  }

  fireEvent.click(
    screen.getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(screen.queryByText("Quick action 2")).toBeNull();
  const remainingLabel = screen.getByText("Quick action 1");
  const remainingPicker = screen.getByRole("button", {
    name: "Quick action 1",
  });
  expect(remainingLabel.getAttribute("for")).toBe(remainingPicker.id);
  expect(remainingPicker.textContent).toContain("Open details");
});

test("reordering keeps quick-action controls and configuration with their stable entries", () => {
  const actions = renderHook(useQuickActions).result.current;
  act(() => {
    actions.addButton({ type: "download" });
    actions.addButton({ type: "tagSearch", namespace: "creator" });
  });
  const buttons = renderHook(useQuickActionButtons).result.current;
  render(<QuickActionsSettings />);
  const list = screen.getByRole("list", { name: "Quick actions" });
  const original = within(list).getAllByRole("listitem");
  const picker = within(original[1]).getByRole("button", {
    name: "Quick action 2",
  });
  const handle = within(original[1]).getByRole("button", {
    name: "Reorder quick action 2: Search by namespace",
  });
  const configuration = within(original[1]).getByText(
    "Tag search configuration",
  );

  act(() => actions.moveButton(buttons[1].id, 0));

  const reordered = within(list).getAllByRole("listitem");
  expect(reordered).toEqual([original[1], original[0]]);
  expect(
    within(reordered[0]).getByRole("button", { name: "Quick action 1" }),
  ).toBe(picker);
  expect(
    within(reordered[0]).getByRole("button", {
      name: "Reorder quick action 1: Search by namespace",
    }),
  ).toBe(handle);
  expect(within(reordered[0]).getByText("Tag search configuration")).toBe(
    configuration,
  );
  fireEvent.click(
    within(reordered[0]).getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(within(list).getAllByRole("listitem")).toEqual([original[0]]);
  expect(screen.queryByText("Tag search configuration")).toBeNull();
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
  fireEvent.click(screen.getByRole("button", { name: "Thumbnails" }));
  expect(
    screen.queryByRole("combobox", { name: "Quick actions display" }),
  ).toBeNull();
  expect(
    screen.getByRole("switch", { name: "Show footer strip" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  const display = screen.getByRole("combobox", {
    name: "Quick actions display",
  });
  expect(display.textContent).toContain("Hover overlay");
  expect(renderHook(useGalleryQuickActionsDisplayMode).result.current).toBe(
    "hover-overlay-bottom",
  );
  const displayModes = [
    ["Hover overlay", "hover-overlay-bottom"],
    ["Hover overlay · menu", "hover-overlay-bottom-combined"],
    ["Overlay", "overlay-bottom"],
    ["Overlay · menu", "overlay-bottom-combined"],
    ["Floating menu button", "button-combined"],
    ["Footer", "footer-below"],
    ["Footer · menu", "footer-below-combined"],
    ["File info strip · menu", "footer-strip-combined"],
    ["Hidden", "hidden"],
  ];
  for (const [label, mode] of displayModes) {
    fireEvent.click(display);
    const option = await screen.findByRole("option", { name: label });
    expect(
      screen.getAllByRole("option").map((entry) => entry.textContent),
    ).toEqual(displayModes.map(([entryLabel]) => entryLabel));
    expect(
      within(screen.getByRole("group", { name: "On thumbnail" }))
        .getAllByRole("option")
        .map((entry) => entry.textContent),
    ).toEqual(displayModes.slice(0, 5).map(([entryLabel]) => entryLabel));
    expect(
      within(screen.getByRole("group", { name: "Below thumbnail" }))
        .getAllByRole("option")
        .map((entry) => entry.textContent),
    ).toEqual(displayModes.slice(5, 8).map(([entryLabel]) => entryLabel));
    fireEvent.pointerDown(option, { pointerType: "mouse", button: 0 });
    fireEvent.click(option);
    expect(renderHook(useGalleryQuickActionsDisplayMode).result.current).toBe(
      mode,
    );
    expect(display.textContent).toContain(label);
    expect(
      JSON.parse(localStorage.getItem("hyaway-gallery-settings") ?? "{}").state
        .quickActionsDisplayMode,
    ).toBe(mode);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  }
});

test("groups gallery, thumbnail, and interaction controls by purpose", () => {
  render(<ThumbnailGalleryDisplaySettings />);

  fireEvent.click(screen.getByRole("button", { name: "Gallery" }));
  expect(screen.getByText("Between columns")).toBeTruthy();
  expect(screen.getByText("Layout transition")).toBeTruthy();
  expect(screen.queryByText("Hover zoom")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Thumbnails" }));
  expect(screen.getByText("Image background")).toBeTruthy();
  expect(screen.getByText("Image loading")).toBeTruthy();
  expect(screen.getByRole("switch", { name: "Hover zoom" })).toBeTruthy();
  expect(screen.queryByText("Layout transition")).toBeNull();
  expect(
    screen.queryByRole("combobox", { name: "Quick actions display" }),
  ).toBeNull();

  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  const primary = screen.getByRole("button", { name: "Primary action" });
  const secondary = screen.getByRole("button", {
    name: "Secondary action (right-click)",
  });
  const quickActionsDisplay = screen.getByRole("combobox", {
    name: "Quick actions display",
  });
  expect(
    primary.compareDocumentPosition(secondary) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
  expect(
    secondary.compareDocumentPosition(quickActionsDisplay) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).not.toBe(0);
});

test.each([
  ["spacing", "Gallery"],
  ["animation", "Gallery"],
  ["image-loading", "Thumbnails"],
  ["tags", "Gallery"],
])("opens a current section for previously saved %s", (saved, expected) => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.setLastOpenSection(saved));
  render(<ThumbnailGalleryDisplaySettings defaultOpen />);
  expect(
    screen
      .getByRole("button", { name: expected })
      .getAttribute("aria-expanded"),
  ).toBe("true");
});

test("keeps tag sorting available as a separate section", () => {
  render(<TagsSidebarSettings idPrefix="tags-" />);
  expect(screen.getByText("Sort tags by")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Count" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Namespace" }));
  expect(renderHook(useTagsSortMode).result.current).toBe("namespace");
});

test("offers and persists quick-actions menus for both click bindings", async () => {
  render(<Settings idPrefix="page-" />);
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  for (const [label, useBinding] of [
    ["Primary action", useThumbnailPrimaryAction],
    ["Secondary action (right-click)", useThumbnailSecondaryAction],
  ] as const) {
    fireEvent.click(screen.getByRole("button", { name: label }));
    if (label === "Primary action") {
      fireEvent.click(await screen.findByRole("menuitem", { name: "General" }));
    }
    const option = await screen.findByRole("menuitemradio", {
      name: "Open quick actions",
    });
    fireEvent.click(option);
    expect(renderHook(useBinding).result.current).toEqual({
      type: "quickActions",
    });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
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
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  expect(screen.queryByRole("combobox", { name: "Profile" })).toBeNull();
  expect(screen.queryByRole("button", { name: /Remove/ })).toBeNull();
  expect(
    screen.queryByRole("switch", { name: "Show context menu on right-click" }),
  ).toBeNull();

  const primary = screen.getByRole("button", { name: "Primary action" });
  fireEvent.click(primary);
  fireEvent.click(await screen.findByRole("menuitem", { name: "General" }));
  expect(
    await screen.findByRole("menuitemradio", { name: "No action" }),
  ).toBeTruthy();
  const menuOption = await screen.findByRole("menuitemradio", {
    name: "Open context menu",
  });

  expect(
    menuOption.querySelector("svg")?.classList.contains("tabler-icon-list"),
  ).toBe(true);
  fireEvent.click(menuOption);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  expect(document.getElementById("page-thumbnail-action-primary")).toBeTruthy();

  fireEvent.click(
    screen.getByRole("button", { name: "Secondary action (right-click)" }),
  );
  const noAction = await screen.findByRole("menuitemradio", {
    name: "Browser context menu",
  });
  expect(
    noAction.querySelector("svg")?.classList.contains("tabler-icon-browser"),
  ).toBe(true);
  expect(screen.queryByRole("menuitemradio", { name: "No action" })).toBeNull();
  fireEvent.click(noAction);
  expect(renderHook(useThumbnailSecondaryAction).result.current).toEqual({
    type: "none",
  });
  expect(
    screen.getByRole("button", { name: "Secondary action (right-click)" })
      .textContent,
  ).toContain("Browser context menu");

  await addQuickAction("Archive / Unarchive", "File management");
  await addQuickAction("Archive / Unarchive", "File management");
  const before = renderHook(useQuickActionButtons).result.current;
  expect(before).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Quick action 1" }));
  expect(screen.queryByRole("menuitemradio", { name: "No action" })).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "Open context menu" }),
  ).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "Open quick actions" }),
  ).toBeNull();
  await selectQuickAction("Open details", "Open & download");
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

test("keeps quick-action editing outside thumbnail interaction settings", async () => {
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
  fireEvent.click(
    thumbnail.getByRole("button", { name: "Thumbnail interaction" }),
  );
  await addQuickAction("Archive / Unarchive", "File management");
  const dedicatedPicker = dedicated.getByRole("button", {
    name: "Quick action 1",
  });
  expect(
    thumbnail.queryByRole("button", { name: "Quick action 1" }),
  ).toBeNull();
  expect(
    thumbnail.queryByRole("button", { name: "Add quick action" }),
  ).toBeNull();
  expect(
    thumbnail
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Gallery",
    "Show files",
    "Thumbnails",
    "Thumbnail interaction",
  ]);
  fireEvent.click(dedicatedPicker);
  await selectQuickAction("Download", "Open & download");
  expect(dedicatedPicker.textContent).toContain("Download");
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "open",
  });
  fireEvent.click(
    dedicated.getByRole("button", { name: "Remove quick action 1" }),
  );
  expect(
    thumbnail.queryByRole("button", { name: "Quick action 1" }),
  ).toBeNull();
});

test("keeps hover zoom configurable while thumbnail buttons are shown", async () => {
  render(<Settings openMultiple />);
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Thumbnails" }));

  const zoom = screen.getByRole("switch", { name: "Hover zoom" });
  expect(zoom.getAttribute("aria-checked")).toBe("true");
  await addQuickAction("Archive / Unarchive", "File management");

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

test("edits current gallery Show files in sidebar popover with default actions", () => {
  const { result: filterActions } = renderHook(() => useGalleryFilterActions());
  act(() => {
    filterActions.current.resetAll();
  });

  const { result: currentHidden } = renderHook(() =>
    useGalleryHiddenStatuses("remotePage:p1"),
  );
  const { result: defaultHidden } = renderHook(() =>
    useDefaultGalleryHiddenStatuses(),
  );

  render(
    <ThumbnailGalleryDisplaySettings
      idPrefix="popover-"
      filterViewKey="remotePage:p1"
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show files" }));

  const archivedSwitch = screen.getByRole("switch", { name: "Archived" });
  expect(archivedSwitch.getAttribute("aria-checked")).toBe("true");
  expect(screen.getByRole("button", { name: "Hide all" })).toBeTruthy();

  fireEvent.click(archivedSwitch);
  expect(currentHidden.current).toEqual(["archived"]);
  expect(defaultHidden.current).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Set as default" }));
  expect(defaultHidden.current).toEqual(["archived"]);

  fireEvent.click(screen.getByRole("button", { name: "Show all" }));
  expect(currentHidden.current).toEqual([]);

  fireEvent.click(screen.getByRole("button", { name: "Reset to default" }));
  expect(currentHidden.current).toEqual(["archived"]);

  act(() => filterActions.current.resetAll());
});

test("allows click menus but not menu and page utilities as quick actions", async () => {
  render(<Settings />);
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  const primary = screen.getByRole("button", { name: "Primary action" });
  fireEvent.click(primary);
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "File management" }),
  );
  const archive = await screen.findByRole("menuitemradio", {
    name: "Archive / Unarchive",
  });
  expect(screen.queryByRole("menuitemradio", { name: "Archive" })).toBeNull();
  expect(screen.queryByRole("menuitemradio", { name: "Unarchive" })).toBeNull();
  expect(
    screen.getByRole("menuitemradio", { name: "Trash / Undelete" }),
  ).toBeTruthy();
  expect(screen.queryByRole("menuitemradio", { name: "Undelete" })).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "New review from here" }),
  ).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "Add to review from here" }),
  ).toBeNull();
  fireEvent.click(archive);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "archive",
  });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

  const addPicker = screen.getByRole("button", {
    name: "Add quick action",
  });
  fireEvent.click(addPicker);
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "File management" }),
  );
  expect(
    await screen.findByRole("menuitemradio", { name: "Archive / Unarchive" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("menuitemradio", { name: "Open context menu" }),
  ).toBeNull();
  expect(screen.queryByRole("menuitemradio", { name: "Ratings" })).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "Clear API views" }),
  ).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "New review from here" }),
  ).toBeNull();
  expect(
    screen.queryByRole("menuitemradio", { name: "Add to review from here" }),
  ).toBeNull();

  await selectQuickAction("Archive / Unarchive");
  fireEvent.click(primary);
  fireEvent.click(await screen.findByRole("menuitem", { name: "General" }));
  const menuOption = await screen.findByRole("menuitemradio", {
    name: "Open context menu",
  });
  fireEvent.click(menuOption);
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
});

test("keeps binding defaults at the top and nests the remaining actions", async () => {
  render(<Settings />);
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  const primary = screen.getByRole("button", { name: "Primary action" });
  fireEvent.click(primary);
  const primaryMenu = await screen.findByRole("menu");
  expect(
    within(primaryMenu)
      .getAllByRole("menuitemradio")
      .map((item) => item.textContent),
  ).toEqual(["Open details", "No action"]);
  expect(
    within(primaryMenu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual([
    "General",
    "Ratings & tags",
    "File management",
    "Open & download",
  ]);
  expect(
    screen.queryByRole("menuitemradio", { name: "Pick rating" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Open & download" }));
  expect(
    await screen.findByRole("menuitemradio", { name: "Download" }),
  ).toBeTruthy();
  expect(
    screen.getAllByRole("menuitemradio", { name: "Open details" }),
  ).toHaveLength(2);
  await selectQuickAction("Download");
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "download",
  });
  fireEvent.click(primary);
  await selectQuickAction("Open details");
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "open",
  });
  fireEvent.click(primary);
  await selectQuickAction("No action");
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type: "none",
  });

  const secondary = screen.getByRole("button", {
    name: "Secondary action (right-click)",
  });
  fireEvent.click(secondary);
  const secondaryMenu = await screen.findByRole("menu");
  expect(
    within(secondaryMenu)
      .getAllByRole("menuitemradio")
      .map((item) => item.textContent),
  ).toEqual([
    "Open context menu",
    "Open quick actions",
    "Browser context menu",
  ]);
  expect(
    within(secondaryMenu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Ratings & tags", "File management", "Open & download"]);
  expect(
    screen.queryByRole("menuitemradio", { name: "Open details" }),
  ).toBeNull();
  fireEvent.click(secondary);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Add quick action" }));
  const menu = await screen.findByRole("menu");
  expect(
    within(menu)
      .queryAllByRole("menuitemradio")
      .map((item) => item.textContent),
  ).toEqual([]);
  expect(
    within(menu)
      .getAllByRole("menuitem")
      .map((item) => item.textContent),
  ).toEqual(["Ratings & tags", "File management", "Open & download"]);
  expect(screen.queryByRole("menuitemradio", { name: "Download" })).toBeNull();
  expect(renderHook(useQuickActionButtons).result.current).toEqual([]);
  await selectQuickAction("Download", "Open & download");
  expect(renderHook(useQuickActionButtons).result.current[0].action).toEqual({
    type: "download",
  });
});

test.each([
  ["Quick rate", "rating", "Rating configuration"],
  ["Pick rating", "ratingMenu", "Rating configuration"],
  ["Quick tag", "tag", "Tag configuration"],
])("adds %s from Ratings & tags", async (name, type, editor) => {
  render(<QuickActionsSettings />);
  await addQuickAction(name, "Ratings & tags");
  expect(screen.getByText(editor)).toBeTruthy();
  expect(renderHook(useQuickActionButtons).result.current[0].action).toEqual({
    type,
  });
});

test("groups all rating and tag quick actions inside Ratings & tags", async () => {
  render(<QuickActionsSettings />);
  fireEvent.click(screen.getByRole("button", { name: "Add quick action" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Ratings & tags" }),
  );
  const menus = await screen.findAllByRole("menu");
  const submenu = within(menus[menus.length - 1]);
  expect(
    submenu.getAllByRole("menuitemradio").map((item) => item.textContent),
  ).toEqual([
    "Quick rate",
    "Pick rating",
    "Quick tag",
    "Show file tags",
    "Search by namespace",
    "Find similar files",
  ]);
  fireEvent.click(submenu.getByRole("menuitemradio", { name: "Quick rate" }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(renderHook(useQuickActionButtons).result.current[0].action).toEqual({
    type: "rating",
  });
});

test.each([
  ["Quick rate", "rating"],
  ["Pick rating", "ratingMenu"],
])("opens the parameter editor for %s", async (name, type) => {
  render(<ThumbnailGalleryDisplaySettings />);
  fireEvent.click(
    screen.getByRole("button", { name: "Thumbnail interaction" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Primary action" }));
  await selectQuickAction(name, "Ratings & tags");
  expect(await screen.findByText("Rating configuration")).toBeTruthy();
  expect(renderHook(useThumbnailPrimaryAction).result.current).toEqual({
    type,
  });
});
