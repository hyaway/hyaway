// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemInteractionLayer,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import {
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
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

test("an unassigned primary remains focusable and leaves native right-click untouched", () => {
  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
      primaryAction={{ type: "none" }}
      secondaryAction={{ type: "none" }}
    />,
  );
  const button = screen.getByRole("button", { name: "File 42" });
  expect(button.getAttribute("aria-disabled")).toBe("true");
  expect(button.getAttribute("tabindex")).toBe("0");
  expect(fireEvent.contextMenu(button)).toBe(true);
});

test("secondary Open navigates contextually without enabling primary activation", () => {
  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
      primaryAction={{ type: "none" }}
      secondaryAction={{ type: "open" }}
    />,
  );
  expect(
    fireEvent.contextMenu(screen.getByRole("button", { name: "File 42" })),
  ).toBe(false);
  expect(navigate).toHaveBeenCalledWith({
    to: fileLink.to,
    params: fileLink.params,
  });
});

test("primary context menu works while secondary remains the native browser menu", async () => {
  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
      primaryAction={{ type: "contextMenu" }}
      secondaryAction={{ type: "none" }}
      contextMenu={(anchor) => (
        <ContextMenuContent anchor={anchor}>
          <ContextMenuItem>Open file</ContextMenuItem>
        </ContextMenuContent>
      )}
    />,
  );
  const trigger = screen.getByRole("button", { name: "File 42" });
  expect(fireEvent.contextMenu(trigger)).toBe(true);
  fireEvent.click(trigger);
  expect(
    await screen.findByRole("menuitem", { name: "Open file" }),
  ).toBeTruthy();
});

test("secondary context menu still opens with no primary action", async () => {
  render(
    <ThumbnailGalleryItemPrimaryAction
      fileLink={fileLink}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
      primaryAction={{ type: "none" }}
      secondaryAction={{ type: "contextMenu" }}
      contextMenu={(anchor) => (
        <ContextMenuContent anchor={anchor}>
          <ContextMenuItem>Archive</ContextMenuItem>
        </ContextMenuContent>
      )}
    />,
  );
  expect(
    fireEvent.contextMenu(screen.getByRole("button", { name: "File 42" })),
  ).toBe(false);
  expect(await screen.findByRole("menuitem", { name: "Archive" })).toBeTruthy();
});
