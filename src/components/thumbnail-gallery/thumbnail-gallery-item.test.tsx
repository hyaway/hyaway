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
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IconArchive } from "@tabler/icons-react";
import { ThumbnailGalleryItem } from "./thumbnail-gallery-item";
import type * as Router from "@tanstack/react-router";
import { FileMetadataSchema } from "@/integrations/hydrus-api/models";
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";
import {
  useQuickActionButtons,
  useQuickActions,
} from "@/stores/quick-actions-store";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => vi.fn(),
  Link: ({
    to,
    params,
    ref,
    ...props
  }: React.ComponentProps<"a"> & {
    to: string;
    params?: Record<string, string>;
    ref?: React.Ref<HTMLAnchorElement>;
  }) => (
    <a
      ref={ref}
      href={to.replace("$fileId", params?.fileId ?? "")}
      {...props}
    />
  ),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));

vi.mock("./thumbnail-gallery-item-content", () => ({
  ThumbnailGalleryItemContent: () => <div data-testid="pixels" />,
}));
vi.mock("./thumbnail-action-executor", () => ({
  useThumbnailItemActions: () => ({
    getCommand: (action: { type: string }) => ({
      id: action.type,
      label: action.type === "archive" ? "Archive / Unarchive" : action.type,
      icon: IconArchive,
      onClick: vi.fn(),
      disabled: false,
    }),
  }),
}));
vi.mock("./thumbnail-gallery-item-context-menu", () => ({
  ThumbnailGalleryItemContextMenu: ({ anchor }: { anchor?: Element }) => (
    <ContextMenuContent anchor={anchor}>
      <ContextMenuItem>File action</ContextMenuItem>
    </ContextMenuContent>
  ),
}));

const item = FileMetadataSchema.parse({
  file_id: 42,
  hash: "test",
  width: 640,
  height: 480,
  mime: "image/png",
  ext: "png",
  filetype_enum: 2,
  filetype_forced: false,
  filetype_human: "PNG",
  duration: null,
  has_audio: false,
  num_frames: null,
  num_words: null,
  size: 1024,
});

beforeEach(() => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quick = renderHook(useQuickActions).result.current;
  act(() => {
    actions.reset();
    interactions.reset();
    quick.reset();
  });
});
afterEach(cleanup);

function renderItem() {
  render(
    <ThumbnailGalleryItem
      item={item}
      virtualRow={{ lane: 0, index: 0, start: 0 }}
      lanes={3}
      totalItemsCount={9}
      width={200}
      height={150}
      scrollMargin={0}
    />,
  );
}

test("keeps hover zoom with stationary controls positioned above the footer", () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const interactions = renderHook(useQuickActions).result.current;
  renderItem();

  expect(screen.getByRole("link", { name: "File 42, image" })).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  expect(
    screen.getByTestId("pixels").parentElement?.getAttribute("data-hover-zoom"),
  ).toBe("surface");

  act(() => interactions.addButton({ type: "archive" }));
  expect(
    screen.getByRole("button", {
      name: "Archive / Unarchive for File 42, image",
    }),
  ).toBeTruthy();
  expect(
    screen.getByTestId("pixels").parentElement?.getAttribute("data-hover-zoom"),
  ).toBe("surface");
  const more = screen.getByRole("button", {
    name: "Archive / Unarchive for File 42, image",
  });
  expect(more.parentElement?.classList.contains("bottom-6")).toBe(true);
  expect(more.parentElement?.classList.contains("right-0")).toBe(true);
  expect(screen.getByTestId("pixels").parentElement?.contains(more)).toBe(
    false,
  );

  act(() => actions.setShowFooter(false));
  expect(more.parentElement?.classList.contains("bottom-0")).toBe(true);
  expect(more.parentElement?.classList.contains("bottom-6")).toBe(false);

  const buttons = renderHook(useQuickActionButtons).result.current;
  act(() => interactions.removeButton(buttons[0].id));
  expect(
    screen.getByTestId("pixels").parentElement?.getAttribute("data-hover-zoom"),
  ).toBe("surface");
});

test("opens actions from the thumbnail without relying on right-click", async () => {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => {
    actions.setPrimaryAction({ type: "contextMenu" });
    actions.setSecondaryAction({ type: "none" });
  });
  renderItem();
  fireEvent.click(screen.getByRole("button", { name: "File 42, image" }));
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
});

test("keeps the tile's menu presentation active for overflow without a custom context menu", async () => {
  const interactions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quick = renderHook(useQuickActions).result.current;
  act(() => {
    interactions.setSecondaryAction({ type: "none" });
    for (let index = 0; index < 5; index++) quick.addButton({ type: "open" });
  });
  renderItem();
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42, image" }),
  );
  expect(
    await screen.findAllByRole("menuitem", { name: "Open file" }),
  ).toHaveLength(2);
  expect(screen.getByTestId("pixels").closest("[data-menu-open]")).toBeTruthy();
});
