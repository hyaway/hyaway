// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IconArchive } from "@tabler/icons-react";
import { ThumbnailFilmstripItemInteractions } from "./thumbnail-gallery-item-interactions";
import type * as Router from "@tanstack/react-router";
import type { ThumbnailActionButton } from "@/stores/thumbnail-interaction-settings-store";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({
  buttons: [] as Array<ThumbnailActionButton>,
  primary: vi.fn(),
  secondary: vi.fn(),
  archive: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => mocks.navigate,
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
      href={to
        .replace("$direction", params?.direction ?? "")
        .replace("$fileId", params?.fileId ?? "")}
      {...props}
    />
  ),
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailPrimaryAction: mocks.primary,
  useThumbnailSecondaryAction: mocks.secondary,
  useThumbnailActionButtons: () => mocks.buttons,
}));
vi.mock("./thumbnail-action-executor", () => ({
  useThumbnailItemActions: () => ({
    getCommand: () => ({
      id: "archive",
      label: "Archive",
      icon: IconArchive,
      onClick: mocks.archive,
    }),
  }),
}));
vi.mock("./thumbnail-gallery-item-context-menu", () => ({
  ThumbnailGalleryItemContextMenu: ({ anchor }: { anchor?: Element }) => (
    <ContextMenuContent anchor={anchor}>
      <ContextMenuItem>Normal file menu</ContextMenuItem>
    </ContextMenuContent>
  ),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));

beforeEach(() => {
  mocks.buttons = [];
  mocks.primary.mockReturnValue({ type: "archive" });
  mocks.secondary.mockReturnValue({ type: "none" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function FilmstripTile({ width = 200 }: { width?: number }) {
  return (
    <ThumbnailFilmstripItemInteractions
      item={{
        file_id: 42,
        mime: "image/png",
        ext: "png",
        filetype_human: "PNG",
      }}
      fileLink={{
        to: "/review/results/$direction/$fileId",
        params: { direction: "right", fileId: "42" },
      }}
      width={width}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
    >
      Thumbnail
    </ThumbnailFilmstripItemInteractions>
  );
}

test.each([
  { buttons: [] },
  { buttons: [{ id: "none", action: { type: "none" } }] },
] satisfies Array<{ buttons: Array<ThumbnailActionButton> }>)(
  "keeps fixed filmstrip click and right-click with no assigned buttons",
  async ({ buttons }) => {
    mocks.buttons = buttons;
    render(<FilmstripTile />);

    const link = screen.getByRole("link", { name: "File 42" });
    expect(link.getAttribute("href")).toBe("/review/results/right/42");
    expect(
      screen.queryByRole("button", { name: "More actions for File 42" }),
    ).toBeNull();
    fireEvent.contextMenu(link);
    expect(
      await screen.findByRole("menuitem", { name: "Normal file menu" }),
    ).toBeTruthy();
    expect(mocks.primary).not.toHaveBeenCalled();
    expect(mocks.secondary).not.toHaveBeenCalled();
  },
);

test("puts all assigned filmstrip buttons behind one overflow, even on a narrow tile", async () => {
  mocks.buttons = [
    { id: "open", action: { type: "open" } },
    { id: "archive", action: { type: "archive" } },
  ];
  render(<FilmstripTile width={40} />);

  expect(
    screen.queryByRole("link", { name: "Open file for File 42" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Archive for File 42" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  expect(
    (await screen.findByRole("menuitem", { name: "Open file" })).getAttribute(
      "href",
    ),
  ).toBe("/review/results/right/42");
  fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
  expect(mocks.archive).toHaveBeenCalledOnce();
});
