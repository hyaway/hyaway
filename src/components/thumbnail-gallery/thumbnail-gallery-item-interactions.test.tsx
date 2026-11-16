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
import { IconArchive } from "@tabler/icons-react";
import {
  ThumbnailFilmstripItemInteractions,
  ThumbnailGalleryItemInteractions,
} from "./thumbnail-gallery-item-interactions";
import type * as Router from "@tanstack/react-router";
import type { QuickActionButton } from "@/lib/quick-actions";
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({
  buttons: [] as Array<QuickActionButton>,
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
}));
vi.mock("@/stores/quick-actions-store", () => ({
  useQuickActionButtons: () => mocks.buttons,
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
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.reset());
  mocks.buttons = [];
  mocks.primary.mockReturnValue({ type: "archive" });
  mocks.secondary.mockReturnValue({ type: "none" });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function TestTile({
  width = 200,
  surface = "filmstrip",
}: {
  width?: number;
  surface?: "gallery" | "filmstrip";
}) {
  const Interactions =
    surface === "gallery"
      ? ThumbnailGalleryItemInteractions
      : ThumbnailFilmstripItemInteractions;
  return (
    <Interactions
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
    </Interactions>
  );
}

test("keeps fixed filmstrip click and right-click with no assigned buttons", async () => {
  mocks.buttons = [];
  render(<TestTile />);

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
});

test.each([true, false])(
  "filmstrip always groups actions behind bolt when combining gallery actions is %s",
  async (combine) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setCombineQuickActions(combine));
    mocks.buttons = [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ];
    render(<TestTile width={40} />);

    expect(
      screen.queryByRole("link", { name: "Open file for File 42" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Archive for File 42" }),
    ).toBeNull();
    const trigger = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
    fireEvent.click(trigger);
    expect(
      (await screen.findByRole("menuitem", { name: "Open file" })).getAttribute(
        "href",
      ),
    ).toBe("/review/results/right/42");
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledOnce();
  },
);

test("combining gallery actions switches between individual actions and one bolt menu", async () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  mocks.primary.mockReturnValue({ type: "open" });
  mocks.buttons = [
    { id: "open", action: { type: "open" } },
    { id: "archive", action: { type: "archive" } },
  ];
  render(<TestTile surface="gallery" />);
  expect(
    screen.getByRole("link", { name: "Open file for File 42" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Archive for File 42" }),
  ).toBeTruthy();

  act(() => actions.setCombineQuickActions(true));
  expect(
    screen.queryByRole("link", { name: "Open file for File 42" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Archive for File 42" }),
  ).toBeNull();
  const trigger = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
  fireEvent.click(trigger);
  const open = await screen.findByRole("menuitem", { name: "Open file" });
  expect(open.getAttribute("href")).toBe("/review/results/right/42");
  expect(
    screen.getAllByRole("menuitem").map((item) => item.textContent),
  ).toEqual(["Open file", "Archive"]);

  act(() => actions.setCombineQuickActions(false));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(
    screen.getByRole("link", { name: "Open file for File 42" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
});

test.each([0, 1])(
  "collapsed gallery shows a bolt button only with assigned actions (%s)",
  async (count) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setCombineQuickActions(true));
    mocks.buttons = count
      ? [{ id: "archive", action: { type: "archive" } }]
      : [];
    render(<TestTile surface="gallery" width={40} />);
    const trigger = screen.queryByRole("button", {
      name: "More actions for File 42",
    });
    if (count === 0) {
      expect(trigger).toBeNull();
    } else {
      if (!trigger) throw new Error("Missing grouped quick actions button");
      expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
      expect(
        trigger
          .querySelector(".tabler-icon-bolt-filled")
          ?.classList.contains("group-aria-expanded/quick-actions:block"),
      ).toBe(true);
      expect(
        trigger
          .querySelector(".tabler-icon-bolt")
          ?.classList.contains("group-hover/quick-actions:hidden"),
      ).toBe(false);
      fireEvent.click(trigger);
      fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
      expect(mocks.archive).toHaveBeenCalledOnce();
    }
  },
);
