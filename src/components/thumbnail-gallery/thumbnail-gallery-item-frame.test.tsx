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
import { IconArchive } from "@tabler/icons-react";

import { FILE_COMMAND_DEFINITIONS } from "@/lib/file-commands";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";
import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemInteractionLayer,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import type { FileItemActions } from "@/components/file-actions/file-action-executor";
import type * as Router from "@tanstack/react-router";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { QuickActionButton } from "@/lib/quick-actions";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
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

test("keeps the card fixed and zooms only its image while a menu is open", () => {
  render(
    <ThumbnailGalleryItemVisual data-testid="visual" hoverZoom menuOpen>
      Visual content
    </ThumbnailGalleryItemVisual>,
  );

  const visual = screen.getByTestId("visual");
  expect(visual.className).toContain("pointer-events-none");
  expect(visual.className).toContain(
    "pointer-hover:group-hover:[&_img]:scale-(--thumbnail-hover-scale)",
  );
  expect(visual.className).not.toContain("group-hover:scale-");
  expect(visual.className).not.toContain("pointer-hover:scale-");
  expect(visual.className).not.toContain("group-active:");
  expect(visual.getAttribute("data-hover-zoom")).toBe("image");
});

test("guards filmstrip image zoom by pointer capability", () => {
  render(
    <ThumbnailGalleryItemVisual data-testid="visual" hoverZoom>
      Visual content
    </ThumbnailGalleryItemVisual>,
  );

  const visual = screen.getByTestId("visual");
  expect(visual.className).toContain(
    "pointer-hover:group-hover:[&_img]:scale-(--thumbnail-hover-scale)",
  );
  expect(visual.className).not.toContain(
    " group-hover:[&_img]:scale-(--thumbnail-hover-scale)",
  );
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
  displayMode = "footer-below",
}: {
  width?: number;
  primaryAction?: ThumbnailAction;
  buttons?: Array<QuickActionButton>;
  secondaryAction?: ThumbnailAction;
  tabIndex?: number;
  displayMode?: React.ComponentProps<
    typeof ThumbnailGalleryItemPrimaryAction
  >["displayMode"];
} = {}) {
  const renderMenu = vi.fn((anchor: Element | undefined) => (
    <ContextMenuContent anchor={anchor}>
      <ContextMenuItem>File action</ContextMenuItem>
    </ContextMenuContent>
  ));
  const setFocusTarget = vi.fn();
  const commands: FileItemActions = {
    isTagsOpen: false,
    getRatingService: () => undefined,
    getCommand: (action) => {
      const type = typeof action === "string" ? action : action.type;
      const definition = FILE_COMMAND_DEFINITIONS[type];
      return {
        id: type,
        label: definition.label,
        icon: IconArchive,
        onClick: vi.fn(),
        disabled: false,
        external:
          type === "openInNewTab" ||
          type === "openOriginal" ||
          type === "openThumbnail",
        variant: type === "trash" ? "destructive" : undefined,
      };
    },
    reviewSource: undefined,
    queueRemaining: 0,
  };

  render(
    <ThumbnailGalleryItemFrame>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={width}
        itemIndex={7}
        tabIndex={tabIndex}
        aria-label="File 42"
        primaryAction={primaryAction}
        commands={commands}
        buttons={buttons}
        displayMode={displayMode}
        secondaryAction={secondaryAction}
        setFocusTarget={setFocusTarget}
        contextMenu={renderMenu}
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
  expect(renderMenu).toHaveBeenLastCalledWith(primary, false, undefined);
});

test("places custom action buttons outside the real link", () => {
  const { renderMenu } = renderInteractiveItem({
    buttons: [{ id: "archive", action: { type: "archive" } }],
    secondaryAction: { type: "none" },
  });
  const link = screen.getByRole("link", { name: "File 42" });
  const action = screen.getByRole("button", {
    name: "Archive / Unarchive for File 42",
  });
  expect(link.contains(action)).toBe(false);
  expect(link.getAttribute("href")).toBe("/file/42");
  expect(action.closest('[data-slot="context-menu-trigger"]')).toBeNull();
  expect(action.parentElement?.getAttribute("data-appearance")).toBe(
    "footer-below",
  );
  expect(action.classList.contains("opacity-50")).toBe(false);
  expect(action.className).not.toContain("hover:opacity-100");
  expect(action.className).toContain("focus-visible:inset-ring-3");
  expect(action.className).toContain("focus-visible:inset-ring-black");
  expect(action.className).toContain("dark:focus-visible:inset-ring-white");
  expect(renderMenu).toHaveBeenCalledWith(undefined, false, undefined);
});

test.each([
  "footer-below",
  "footer-below-combined",
  "footer-strip-combined",
] as const)(
  "uses the sidebar's flat highlight for %s and keeps it visible",
  (displayMode) => {
    renderInteractiveItem({
      displayMode,
      buttons: [{ id: "archive", action: { type: "archive" } }],
    });
    const row = document.querySelector('[data-slot="thumbnail-quick-actions"]');
    const button = row?.querySelector("button");
    expect(button?.className).not.toContain("bg-accent");
    expect(button?.className).not.toContain("--accent:var(--primary)");
    expect(button?.className).not.toContain("bg-secondary");
    expect(button?.className).toContain("hover:bg-sidebar-accent");
    expect(button?.className).toContain("dark:hover:bg-sidebar-accent");
    expect(button?.className).toContain("aria-expanded:bg-sidebar-accent");
    expect(button?.className).not.toContain("dark:hover:bg-muted/50");
    expect(button?.className).not.toContain("bg-foreground/10");
    expect(row?.className).not.toContain("pointer-hover:opacity-0");
    if (displayMode === "footer-strip-combined") {
      expect(row?.classList.contains("bg-muted")).toBe(true);
      expect(row?.classList.contains("text-muted-foreground")).toBe(true);
      expect(button?.classList.contains("font-normal")).toBe(true);
    }
  },
);

test("keeps Button (combined) visible without hovering", () => {
  renderInteractiveItem({
    displayMode: "button-combined",
    buttons: [{ id: "archive", action: { type: "archive" } }],
  });
  const row = document.querySelector('[data-slot="thumbnail-quick-actions"]');
  expect(row?.className).not.toContain("opacity-0");
  expect(row?.className).not.toContain("transition-opacity");
});

test.each(["overlay-bottom", "overlay-bottom-combined"] as const)(
  "keeps %s visible without hover while retaining on-image button styling",
  (displayMode) => {
    renderInteractiveItem({
      displayMode,
      buttons: [{ id: "archive", action: { type: "archive" } }],
    });

    const row = document.querySelector('[data-slot="thumbnail-quick-actions"]');
    expect(row?.getAttribute("data-appearance")).toBe(displayMode);
    expect(row?.className).toContain("inset-x-0");
    expect(row?.className).toContain("bottom-0");
    expect(row?.className).not.toContain("opacity-0");
    expect(row?.className).not.toContain("transition-opacity");
    const button = screen.getByRole("button", {
      name:
        displayMode === "overlay-bottom"
          ? "Archive / Unarchive for File 42"
          : "More actions for File 42",
    });
    expect(button.className).toContain("bg-neutral-900/15");
    expect(button.className).toContain("text-neutral-50");
    expect(button.className).toContain("h-11");
  },
);

test.each(["hover-overlay-bottom", "hover-overlay-bottom-combined"] as const)(
  "reveals %s on fine-pointer hover, focus, or an open menu",
  (displayMode) => {
    renderInteractiveItem({
      displayMode,
      buttons: [{ id: "archive", action: { type: "archive" } }],
    });
    const row = document.querySelector('[data-slot="thumbnail-quick-actions"]');
    expect(row?.className).toContain("pointer-hover:opacity-0");
    expect(row?.className).toContain("pointer-hover:group-hover:opacity-100");
    expect(row?.className).toContain("focus-within:opacity-100");
    expect(row?.className).toContain(
      "group-has-[:is(:focus-visible,[data-keyboard-focus-visible]:focus-within)]:opacity-100",
    );
    expect(row?.className).toContain("group-data-menu-open:opacity-100");
    expect(row?.className).toContain("transition-opacity");
    expect(row?.className).toContain(
      "duration-(--gallery-hover-zoom-duration)",
    );
    expect(row?.className).toContain("ease-out");
  },
);

test("keeps destructive action color without a separate resting background", () => {
  renderInteractiveItem({
    buttons: [{ id: "trash", action: { type: "trash" } }],
    secondaryAction: { type: "none" },
  });
  const action = screen.getByRole("button", {
    name: "Trash / Undelete for File 42",
  });

  expect(action.className).toContain("text-destructive");
  expect(action.className).toContain("hover:bg-destructive/20");
  expect(action.className).not.toContain("bg-destructive/10");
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

test("renders multiple independent buttons with contextual links and roving tab order", () => {
  renderInteractiveItem({
    primaryAction: { type: "contextMenu" },
    buttons: [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ],
    tabIndex: -1,
  });
  const open = screen.getByRole("link", { name: "Open details for File 42" });
  const archive = screen.getByRole("button", {
    name: "Archive / Unarchive for File 42",
  });
  expect(archive.parentElement).toBe(open.parentElement);
  expect(archive.parentElement?.getAttribute("data-appearance")).toBe(
    "footer-below",
  );
  expect(open.getAttribute("href")).toBe("/file/42");
  expect(open.getAttribute("tabindex")).toBe("-1");
  expect(archive.getAttribute("tabindex")).toBe("-1");
  expect(screen.queryByRole("menu")).toBeNull();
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
      .getByRole("link", { name: "Open details for File 42" })
      .getAttribute("href"),
  ).toBe("/file/42");
  expect(screen.getByRole("link", { name: "File 42" })).toBeTruthy();
});

test("reserves the last slot for overflow actions", async () => {
  renderInteractiveItem({
    width: 100,
    buttons: [
      { id: "first", action: { type: "open" } },
      { id: "second", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ],
  });
  const direct = screen.getByRole("link", { name: "Open details for File 42" });
  const overflow = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  expect(direct.parentElement?.className).not.toContain("flex-wrap");
  expect(
    overflow.querySelector("svg")?.classList.contains("tabler-icon-dots"),
  ).toBe(true);
  expect(overflow.className).toContain("transition-none");
  expect(
    screen.queryByRole("button", { name: "Open context menu for File 42" }),
  ).toBeNull();

  fireEvent.click(overflow);
  const hiddenOpen = await screen.findByRole("menuitem", {
    name: "Open details",
  });
  expect(hiddenOpen.getAttribute("href")).toBe("/file/42");
  expect(screen.getAllByRole("menu")).toHaveLength(1);
  expect(screen.queryByRole("menuitem", { name: "File action" })).toBeNull();
  expect(
    await screen.findByRole("menuitem", { name: "Archive / Unarchive" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("menuitem", { name: "Open context menu" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("menuitem", { name: "Archive / Unarchive" }),
  );
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
});

test("marks new-tab actions in the thumbnail overflow menu", async () => {
  renderInteractiveItem({
    width: 88,
    buttons: [
      { id: "open", action: { type: "open" } },
      { id: "original", action: { type: "openOriginal" } },
      { id: "archive", action: { type: "archive" } },
    ],
  });
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  const original = await screen.findByRole("menuitem", {
    name: "Open original file",
  });
  expect(
    original
      .querySelector(".tabler-icon-external-link")
      ?.getAttribute("aria-hidden"),
  ).toBe("true");
  expect(
    screen
      .getByRole("menuitem", { name: "Archive / Unarchive" })
      .querySelector(".tabler-icon-external-link"),
  ).toBeNull();
});

test.each([
  { width: 88, count: 3, visible: 1 },
  { width: 1000, count: 6, visible: 4 },
])(
  "fits footer segments and keeps overflow within five slots at $width px",
  async ({ width, count, visible }) => {
    renderInteractiveItem({
      width,
      displayMode: "footer-below",
      buttons: Array.from({ length: count }, (_, index) => ({
        id: String(index),
        action: { type: "open" },
      })),
    });
    const direct = screen.getAllByRole("link", {
      name: "Open details for File 42",
    });
    expect(direct).toHaveLength(visible);
    expect(direct[0].parentElement?.getAttribute("data-appearance")).toBe(
      "footer-below",
    );
    const overflow = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(direct[0].parentElement).toBe(overflow.parentElement);
    fireEvent.click(overflow);
    expect(
      await screen.findAllByRole("menuitem", { name: "Open details" }),
    ).toHaveLength(count - visible);
  },
);

test("shows only overflow when one slot fits and supports keyboard opening", async () => {
  renderInteractiveItem({
    width: 44,
    secondaryAction: { type: "none" },
    buttons: Array.from({ length: 6 }, (_, index) => ({
      id: String(index),
      action: { type: "open" },
    })),
  });
  expect(
    screen.queryByRole("link", { name: "Open details for File 42" }),
  ).toBeNull();
  const overflow = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  overflow.focus();
  fireEvent.keyDown(overflow, { key: "ArrowDown" });
  expect(
    await screen.findAllByRole("menuitem", { name: "Open details" }),
  ).toHaveLength(6);
  expect(overflow.getAttribute("aria-expanded")).toBe("true");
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
    screen.getAllByRole("link", { name: "Open details for File 42" }),
  ).toHaveLength(2);
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();

  rerender(<ThumbnailGalleryItemPrimaryAction {...props} width={44} />);
  expect(
    screen.getByRole("button", { name: "More actions for File 42" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("link", { name: "Open details for File 42" }),
  ).toBeNull();

  rerender(<ThumbnailGalleryItemPrimaryAction {...props} width={43} />);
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
      width: 44,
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
  await screen.findAllByRole("menuitem", { name: "Open details" });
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
    width: 44,
    secondaryAction: { type: "open" },
    buttons: [
      { id: "one", action: { type: "open" } },
      { id: "two", action: { type: "open" } },
    ],
  });
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  const items = await screen.findAllByRole("menuitem", {
    name: "Open details",
  });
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

test("secondary Open details performs contextual navigation instead of opening a menu", () => {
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

test("menu-only buttons show every configured action in one overflow", async () => {
  renderInteractiveItem({
    width: 200,
    displayMode: "footer-below-combined",
    buttons: [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ],
  });
  expect(
    screen.queryByRole("link", { name: "Open details for File 42" }),
  ).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  expect(
    await screen.findByRole("menuitem", { name: "Open details" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("menuitem", { name: "Archive / Unarchive" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("menuitem", { name: "Open context menu" }),
  ).toBeNull();
});
