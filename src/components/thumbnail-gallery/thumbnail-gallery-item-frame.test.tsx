// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemInteractionLayer,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import type * as Router from "@tanstack/react-router";
import type {
  ThumbnailAction,
  ThumbnailActionButton,
} from "@/stores/thumbnail-interaction-settings-store";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));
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
      href={to.replace("$fileId", params?.fileId ?? "")}
      {...props}
    />
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const fileLink = {
  to: "/file/$fileId",
  params: { fileId: "42" },
} as const;

test("renders a real primary link and registers focus by virtual index", () => {
  const setFocusTarget = vi.fn();
  const onFocus = vi.fn();

  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      width={200}
      itemIndex={7}
      tabIndex={0}
      setFocusTarget={setFocusTarget}
      onFocus={onFocus}
      aria-label="File 42, image"
    />,
  );

  const link = screen.getByRole("link", { name: "File 42, image" });
  expect(link.getAttribute("href")).toBe("/file/42");
  expect(link.getAttribute("tabindex")).toBe("0");
  expect(setFocusTarget).toHaveBeenCalledWith(link, 7);

  link.focus();
  expect(onFocus).toHaveBeenCalledWith(7);
});

test("composes context-menu content outside the primary link", () => {
  render(
    <ThumbnailGalleryItemFrame menuOpen>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={200}
        itemIndex={7}
        tabIndex={0}
        aria-label="File 42"
        contextMenu={() => <button type="button">Menu action</button>}
      />
      <ThumbnailGalleryItemVisual data-testid="visual">
        Visual content
      </ThumbnailGalleryItemVisual>
    </ThumbnailGalleryItemFrame>,
  );

  const link = screen.getByRole("link", { name: "File 42" });
  const menuAction = screen.getByRole("button", { name: "Menu action" });
  const frame = link.closest("[data-menu-open]");

  expect(frame?.getAttribute("data-menu-open")).toBe("");
  expect(link.contains(menuAction)).toBe(false);
  expect(link.contains(screen.getByTestId("visual"))).toBe(false);
});

test("keeps visual content pointer-inert and guards zoom by pointer capability", () => {
  render(
    <ThumbnailGalleryItemVisual
      data-testid="visual"
      hoverZoom="surface"
      menuOpen
    >
      Visual content
    </ThumbnailGalleryItemVisual>,
  );

  const visual = screen.getByTestId("visual");
  expect(visual.className).toContain("pointer-events-none");
  expect(visual.className).toContain(
    "pointer-hover:group-hover:scale-(--thumbnail-hover-scale)",
  );
  expect(visual.className).toContain(
    "pointer-hover:scale-(--thumbnail-hover-scale)",
  );
  expect(visual.className).not.toContain("group-active:");
  expect(visual.getAttribute("data-hover-zoom")).toBe("surface");
});

test("guards filmstrip image zoom by pointer capability", () => {
  render(
    <ThumbnailGalleryItemVisual data-testid="visual" hoverZoom="image">
      Visual content
    </ThumbnailGalleryItemVisual>,
  );

  const visual = screen.getByTestId("visual");
  expect(visual.className).toContain(
    "pointer-hover:group-hover:[&_img]:scale-105",
  );
  expect(visual.className).not.toContain(" group-hover:[&_img]:scale-105");
  expect(visual.className).not.toContain("group-active:");
  expect(visual.getAttribute("data-hover-zoom")).toBe("image");
});

test("keeps the menu ring independent from menu-open zoom", () => {
  render(
    <ThumbnailGalleryItemVisual data-testid="visual" menuOpen>
      Visual content
    </ThumbnailGalleryItemVisual>,
  );

  const visual = screen.getByTestId("visual");
  expect(visual.className).toContain("ring-offset-3");
  expect(visual.className).not.toContain(
    "pointer-hover:scale-(--thumbnail-hover-scale)",
  );
});

test("renders no interaction layer when empty", () => {
  render(
    <ThumbnailGalleryItemInteractionLayer data-testid="interaction-layer" />,
  );

  expect(screen.queryByTestId("interaction-layer")).toBeNull();
});

test("places populated interactions above and outside the primary link", () => {
  render(
    <ThumbnailGalleryItemFrame>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={200}
        itemIndex={7}
        tabIndex={0}
        aria-label="File 42"
      />
      <ThumbnailGalleryItemInteractionLayer data-testid="interaction-layer">
        <button type="button" className="pointer-events-auto">
          Quick action
        </button>
      </ThumbnailGalleryItemInteractionLayer>
    </ThumbnailGalleryItemFrame>,
  );

  const link = screen.getByRole("link", { name: "File 42" });
  const layer = screen.getByTestId("interaction-layer");
  const action = screen.getByRole("button", { name: "Quick action" });

  expect(layer.className).toContain("pointer-events-none");
  expect(layer.className).toContain("z-20");
  expect(link.contains(action)).toBe(false);
});

function renderInteractiveItem({
  width = 200,
  primaryAction = { type: "open" },
  buttons = [],
  secondaryAction = { type: "contextMenu" },
  tabIndex = 0,
  buttonDisplay = "responsive",
}: {
  width?: number;
  primaryAction?: ThumbnailAction;
  buttons?: Array<ThumbnailActionButton>;
  secondaryAction?: ThumbnailAction;
  tabIndex?: number;
  buttonDisplay?: "responsive" | "menu";
} = {}) {
  const renderMenu = vi.fn((anchor: Element | undefined) => (
    <ContextMenuContent anchor={anchor}>
      <ContextMenuItem>File action</ContextMenuItem>
    </ContextMenuContent>
  ));
  const setFocusTarget = vi.fn();

  render(
    <ThumbnailGalleryItemFrame>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={width}
        itemIndex={7}
        tabIndex={tabIndex}
        aria-label="File 42"
        primaryAction={primaryAction}
        buttons={buttons}
        buttonDisplay={buttonDisplay}
        secondaryAction={secondaryAction}
        setFocusTarget={setFocusTarget}
        contextMenu={renderMenu}
        ratingsMenu={(anchor) => (
          <ContextMenuContent anchor={anchor}>
            <ContextMenuItem>Rating controls</ContextMenuItem>
          </ContextMenuContent>
        )}
      />
    </ThumbnailGalleryItemFrame>,
  );
  return { renderMenu, setFocusTarget };
}

test("opens the menu from the primary button even when right-click menus are disabled", async () => {
  const { renderMenu, setFocusTarget } = renderInteractiveItem({
    primaryAction: { type: "contextMenu" },
    secondaryAction: { type: "none" },
  });
  const primary = screen.getByRole("button", { name: "File 42" });
  expect(screen.queryByRole("link")).toBeNull();
  expect(setFocusTarget).toHaveBeenCalledWith(primary, 7);

  fireEvent.click(primary);
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
  expect(renderMenu).toHaveBeenLastCalledWith(primary);
});

test("places the more-actions trigger outside the real link and opens the same menu", async () => {
  const { renderMenu } = renderInteractiveItem({
    buttons: [{ id: "menu", action: { type: "contextMenu" } }],
    secondaryAction: { type: "none" },
  });
  const link = screen.getByRole("link", { name: "File 42" });
  const more = screen.getByRole("button", {
    name: "Open context menu for File 42",
  });
  expect(link.contains(more)).toBe(false);
  expect(link.getAttribute("href")).toBe("/file/42");
  expect(more.closest('[data-slot="context-menu-trigger"]')).toBeNull();
  expect(more.parentElement?.className).toContain("right-1");
  expect(more.parentElement?.className).toContain("bottom-1");
  expect(more.className).toContain("opacity-50");
  expect(more.className).toContain("hover:opacity-100");
  expect(more.className).toContain("focus-visible:opacity-100");
  expect(more.className).toContain("aria-expanded:opacity-100");
  expect(
    more.querySelector("svg")?.classList.contains("tabler-icon-list"),
  ).toBe(true);

  fireEvent.click(more);
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
  expect(renderMenu).toHaveBeenLastCalledWith(more);
});

test("returns to the pointer anchor for right-click after opening from a button", async () => {
  const { renderMenu } = renderInteractiveItem({
    buttons: [{ id: "menu", action: { type: "contextMenu" } }],
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Open context menu for File 42" }),
  );
  const action = await screen.findByRole("menuitem", { name: "File action" });
  fireEvent.keyDown(action, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

  fireEvent.contextMenu(screen.getByRole("link", { name: "File 42" }), {
    clientX: 40,
    clientY: 50,
  });
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
  expect(renderMenu).toHaveBeenLastCalledWith(undefined);
});

test("uses a native, focusable menu button for keyboard activation", async () => {
  renderInteractiveItem({ primaryAction: { type: "contextMenu" } });
  const primary = screen.getByRole("button", { name: "File 42" });
  expect(primary.tagName).toBe("BUTTON");
  expect(primary.getAttribute("tabindex")).toBe("0");
  expect(primary.getAttribute("aria-haspopup")).toBe("menu");
  fireEvent.click(primary);
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
});

test("renders multiple independent buttons with contextual links and roving tab order", async () => {
  renderInteractiveItem({
    primaryAction: { type: "contextMenu" },
    buttons: [
      { id: "open", action: { type: "open" } },
      { id: "menu", action: { type: "contextMenu" } },
    ],
    tabIndex: -1,
  });
  const open = screen.getByRole("link", { name: "Open file for File 42" });
  const more = screen.getByRole("button", {
    name: "Open context menu for File 42",
  });
  expect(open.getAttribute("href")).toBe("/file/42");
  expect(open.getAttribute("tabindex")).toBe("-1");
  expect(more.getAttribute("tabindex")).toBe("-1");
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.click(more);
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
});

test("renders open-file buttons without needing a context menu", () => {
  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      width={200}
      itemIndex={7}
      tabIndex={0}
      aria-label="File 42"
      buttons={[{ id: "open", action: { type: "open" } }]}
    />,
  );
  expect(
    screen
      .getByRole("link", { name: "Open file for File 42" })
      .getAttribute("href"),
  ).toBe("/file/42");
  expect(screen.getByRole("link", { name: "File 42" })).toBeTruthy();
});

test("reserves the last slot for overflow and keeps context-menu actions distinct", async () => {
  renderInteractiveItem({
    width: 100,
    buttons: [
      { id: "first", action: { type: "open" } },
      { id: "second", action: { type: "open" } },
      { id: "menu", action: { type: "contextMenu" } },
    ],
  });
  const direct = screen.getByRole("link", { name: "Open file for File 42" });
  const overflow = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  expect(direct.parentElement?.className).not.toContain("flex-wrap");
  expect(direct.className).toContain("size-11");
  expect(
    overflow.querySelector("svg")?.classList.contains("tabler-icon-dots"),
  ).toBe(true);
  expect(
    screen.queryByRole("button", { name: "Open context menu for File 42" }),
  ).toBeNull();

  fireEvent.click(overflow);
  const hiddenOpen = await screen.findByRole("menuitem", { name: "Open file" });
  expect(hiddenOpen.getAttribute("href")).toBe("/file/42");
  expect(screen.getAllByRole("menu")).toHaveLength(1);
  expect(screen.queryByRole("menuitem", { name: "File action" })).toBeNull();

  const menuAction = screen.getByRole("menuitem", {
    name: "Open context menu",
  });
  expect(
    menuAction.querySelector("svg")?.classList.contains("tabler-icon-list"),
  ).toBe(true);
  fireEvent.keyDown(menuAction, { key: "ArrowRight" });
  const fileAction = await screen.findByRole("menuitem", {
    name: "File action",
  });
  expect(screen.getAllByRole("menu")).toHaveLength(2);
  fireEvent.click(fileAction);
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

test("shows only overflow when one slot fits and supports keyboard opening", async () => {
  renderInteractiveItem({
    width: 52,
    secondaryAction: { type: "none" },
    buttons: Array.from({ length: 6 }, (_, index) => ({
      id: String(index),
      action: { type: "open" },
    })),
  });
  expect(
    screen.queryByRole("link", { name: "Open file for File 42" }),
  ).toBeNull();
  const overflow = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  overflow.focus();
  fireEvent.keyDown(overflow, { key: "ArrowDown" });
  expect(
    await screen.findAllByRole("menuitem", { name: "Open file" }),
  ).toHaveLength(6);
});

test("recalculates the single row as the unscaled tile width changes", () => {
  const props: React.ComponentProps<typeof ThumbnailGalleryItemPrimaryAction> =
    {
      fileLink,
      itemIndex: 7,
      tabIndex: 0,
      "aria-label": "File 42",
      width: 100,
      secondaryAction: { type: "none" },
      buttons: [
        { id: "one", action: { type: "open" } },
        { id: "two", action: { type: "open" } },
      ],
    };
  const { rerender } = render(<ThumbnailGalleryItemPrimaryAction {...props} />);
  expect(
    screen.getAllByRole("link", { name: "Open file for File 42" }),
  ).toHaveLength(2);
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();

  rerender(<ThumbnailGalleryItemPrimaryAction {...props} width={52} />);
  expect(
    screen.getByRole("button", { name: "More actions for File 42" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("link", { name: "Open file for File 42" }),
  ).toBeNull();

  rerender(<ThumbnailGalleryItemPrimaryAction {...props} width={51} />);
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
  expect(screen.getByRole("link", { name: "File 42" })).toBeTruthy();
});

test("releases menu presentation when resizing removes the overflow trigger", async () => {
  const onMenuOpenChange = vi.fn();
  const props: React.ComponentProps<typeof ThumbnailGalleryItemPrimaryAction> =
    {
      fileLink,
      itemIndex: 7,
      tabIndex: 0,
      "aria-label": "File 42",
      width: 52,
      secondaryAction: { type: "none" },
      buttons: [
        { id: "one", action: { type: "open" } },
        { id: "two", action: { type: "open" } },
      ],
      onMenuOpenChange,
    };
  const { rerender } = render(<ThumbnailGalleryItemPrimaryAction {...props} />);
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  await screen.findAllByRole("menuitem", { name: "Open file" });
  expect(onMenuOpenChange).toHaveBeenLastCalledWith(true);
  rerender(<ThumbnailGalleryItemPrimaryAction {...props} width={100} />);
  await waitFor(() => {
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onMenuOpenChange.mock.lastCall?.[0]).toBe(false);
    expect(document.activeElement).toBe(
      screen.getByRole("link", { name: "File 42" }),
    );
  });
});

test("right-clicking an overflow item does not execute the thumbnail's secondary action", async () => {
  renderInteractiveItem({
    width: 52,
    secondaryAction: { type: "open" },
    buttons: [
      { id: "one", action: { type: "open" } },
      { id: "two", action: { type: "open" } },
    ],
  });
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  const items = await screen.findAllByRole("menuitem", { name: "Open file" });
  fireEvent.contextMenu(items[0]);
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("an unassigned secondary action leaves the browser context menu untouched", () => {
  renderInteractiveItem({ secondaryAction: { type: "none" } });
  const event = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
  });

  fireEvent(screen.getByRole("link", { name: "File 42" }), event);
  expect(event.defaultPrevented).toBe(false);
  expect(screen.queryByRole("menu")).toBeNull();
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test.each(["primary", "secondary", "button"] as const)(
  "opens rating controls directly from the %s binding",
  async (trigger) => {
    renderInteractiveItem({
      primaryAction: { type: trigger === "primary" ? "ratings" : "open" },
      secondaryAction: { type: trigger === "secondary" ? "ratings" : "none" },
      buttons:
        trigger === "button"
          ? [{ id: "ratings", action: { type: "ratings" } }]
          : [],
    });
    if (trigger === "primary")
      fireEvent.click(screen.getByRole("button", { name: "File 42" }));
    else if (trigger === "secondary")
      fireEvent.contextMenu(screen.getByRole("link", { name: "File 42" }));
    else
      fireEvent.click(
        screen.getByRole("button", { name: "Ratings for File 42" }),
      );
    expect(
      await screen.findByRole("menuitem", { name: "Rating controls" }),
    ).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "File action" })).toBeNull();
  },
);

test("opens rating controls from overflow without showing the full file menu", async () => {
  renderInteractiveItem({
    width: 52,
    secondaryAction: { type: "none" },
    buttons: [
      { id: "open", action: { type: "open" } },
      { id: "ratings", action: { type: "ratings" } },
    ],
  });
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  const ratings = await screen.findByRole("menuitem", { name: "Ratings" });
  fireEvent.keyDown(ratings, { key: "ArrowRight" });
  expect(
    await screen.findByRole("menuitem", { name: "Rating controls" }),
  ).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "File action" })).toBeNull();
});
test("secondary Open file performs contextual navigation instead of opening a menu", () => {
  renderInteractiveItem({ secondaryAction: { type: "open" } });
  const event = new MouseEvent("contextmenu", {
    bubbles: true,
    cancelable: true,
  });
  fireEvent(screen.getByRole("link", { name: "File 42" }), event);
  expect(event.defaultPrevented).toBe(true);
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(fileLink);
  expect(screen.queryByRole("menu")).toBeNull();
});

test("an unassigned primary action does not navigate but retains secondary activation", async () => {
  renderInteractiveItem({ primaryAction: { type: "none" } });
  const primary = screen.getByRole("button", { name: "File 42" });
  fireEvent.click(primary);
  expect(mocks.navigate).not.toHaveBeenCalled();
  expect(screen.queryByRole("menu")).toBeNull();
  fireEvent.contextMenu(primary);
  expect(
    await screen.findByRole("menuitem", { name: "File action" }),
  ).toBeTruthy();
});

test("menu-only buttons show every assigned action in one overflow", async () => {
  renderInteractiveItem({
    width: 200,
    buttonDisplay: "menu",
    buttons: [
      { id: "none", action: { type: "none" } },
      { id: "open", action: { type: "open" } },
      { id: "menu", action: { type: "contextMenu" } },
    ],
  });
  expect(
    screen.queryByRole("link", { name: "Open file for File 42" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  expect(
    await screen.findByRole("menuitem", { name: "Open file" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("menuitem", { name: "Open context menu" }),
  ).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "No action" })).toBeNull();
});
