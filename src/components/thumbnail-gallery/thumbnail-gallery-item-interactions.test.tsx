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
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  ThumbnailFilmstripItemInteractions,
  ThumbnailGalleryItemInteractions,
} from "./thumbnail-gallery-item-interactions";
import type * as Router from "@tanstack/react-router";
import type { QuickActionButton } from "@/lib/quick-actions";

const mocks = vi.hoisted(() => ({
  buttons: [] as Array<QuickActionButton>,
  primary: vi.fn(),
  secondary: vi.fn(),
  archive: vi.fn(),
  navigate: vi.fn(),
  setRating: vi.fn(),
  prepareOpen: vi.fn(),
}));

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => mocks.navigate,
  Link: ({
    to,
    params,
    ref,
    onClick,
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
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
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
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({ infoMode: "filesize" }),
}));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  useFileRatingCommands: () => ({
    setRating: mocks.setRating,
    isPending: () => false,
  }),
  useFileItemActions: () => ({
    getRatingService: () => ({
      name: "Favourites",
      type: ServiceType.RATING_LIKE,
      type_pretty: "like/dislike",
      star_shape: "heart",
    }),
    getCommand: () => ({
      id: "archive",
      label: "Archive",
      icon: IconArchive,
      onClick: mocks.archive,
    }),
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useEditableRatingServices: () => ({
    ratingServices: [
      [
        "likes",
        {
          name: "Favourites",
          type: ServiceType.RATING_LIKE,
          type_pretty: "like/dislike",
          star_shape: "heart",
        },
      ],
    ],
    readOnlyServiceKeys: new Set<string>(),
    isLoading: false,
    isError: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => true,
    isPending: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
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
  showFooter = true,
}: {
  width?: number;
  surface?: "gallery" | "filmstrip";
  showFooter?: boolean;
}) {
  const Interactions =
    surface === "gallery"
      ? ThumbnailGalleryItemInteractions
      : ThumbnailFilmstripItemInteractions;
  return (
    <Interactions
      item={{
        file_id: 42,
        hash: "a".repeat(64),
        mime: "image/png",
        ext: "png",
        filetype_human: "PNG",
        ratings: { likes: false },
      }}
      fileLink={{
        to: "/review/results/$direction/$fileId",
        params: { direction: "right", fileId: "42" },
        onClick: mocks.prepareOpen,
      }}
      width={width}
      itemIndex={0}
      tabIndex={0}
      aria-label="File 42"
      showFooter={showFooter}
    >
      Thumbnail
    </Interactions>
  );
}

test.each(["primary", "secondary", "button", "overflow", "context menu"])(
  "prepares metadata only when the %s open action is activated",
  async (action) => {
    mocks.primary.mockReturnValue({
      type:
        action === "primary"
          ? "open"
          : action === "context menu"
            ? "contextMenu"
            : "archive",
    });
    mocks.secondary.mockReturnValue({
      type: action === "secondary" ? "open" : "none",
    });
    mocks.buttons =
      action === "button" || action === "overflow"
        ? [{ id: "open", action: { type: "open" } }]
        : [];
    const settings = renderHook(useGallerySettingsActions).result.current;
    act(() =>
      settings.setQuickActionsDisplayMode(
        action === "overflow" ? "button-combined" : "footer-below",
      ),
    );
    render(<TestTile surface="gallery" />);
    expect(mocks.prepareOpen).not.toHaveBeenCalled();

    if (action === "primary") {
      fireEvent.click(screen.getByRole("link", { name: "File 42" }));
    } else if (action === "secondary") {
      fireEvent.contextMenu(screen.getByRole("button", { name: "File 42" }));
    } else if (action === "button") {
      fireEvent.click(
        screen.getByRole("link", { name: "Open details for File 42" }),
      );
    } else {
      fireEvent.click(
        screen.getByRole("button", {
          name: action === "overflow" ? "More actions for File 42" : "File 42",
        }),
      );
      if (action === "context menu") {
        fireEvent.click(await screen.findByRole("menuitem", { name: "Open" }));
      }
      fireEvent.click(
        await screen.findByRole("menuitem", {
          name: "Open details",
        }),
      );
    }

    expect(mocks.prepareOpen).toHaveBeenCalledOnce();
    if (action === "secondary") {
      expect(mocks.prepareOpen.mock.invocationCallOrder[0]).toBeLessThan(
        mocks.navigate.mock.invocationCallOrder[0],
      );
    }
  },
);

test("keeps fixed filmstrip click and right-click with no assigned buttons", async () => {
  mocks.buttons = [];
  render(<TestTile />);

  const link = screen.getByRole("link", { name: "File 42" });
  expect(link.getAttribute("href")).toBe("/review/results/right/42");
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
  fireEvent.contextMenu(link);
  expect(await screen.findByRole("menuitem", { name: "Ratings" })).toBeTruthy();
  expect(mocks.primary).not.toHaveBeenCalled();
  expect(mocks.secondary).not.toHaveBeenCalled();
});

test.each([
  ["footer-below", "footer-below-combined"],
  ["footer-below-combined", "footer-below-combined"],
  ["hover-overlay-bottom", "hover-overlay-bottom-combined"],
  ["hover-overlay-bottom-combined", "hover-overlay-bottom-combined"],
  ["overlay-bottom", "overlay-bottom-combined"],
  ["overlay-bottom-combined", "overlay-bottom-combined"],
  ["footer-strip-combined", "footer-strip-combined"],
  ["button-combined", "button-combined"],
] as const)(
  "filmstrip uses %s as %s without splitting its actions",
  async (mode, expectedMode) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setQuickActionsDisplayMode(mode));
    mocks.buttons = [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ];
    render(<TestTile width={40} />);

    expect(
      screen.queryByRole("link", { name: "Open details for File 42" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Archive for File 42" }),
    ).toBeNull();
    const trigger = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(trigger.parentElement?.getAttribute("data-appearance")).toBe(
      expectedMode,
    );
    expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
    fireEvent.click(trigger);
    expect(
      (
        await screen.findByRole("menuitem", { name: "Open details" })
      ).getAttribute("href"),
    ).toBe("/review/results/right/42");
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledOnce();
  },
);

test("filmstrip Hidden mode hides assigned buttons but preserves its contextual link and menu", async () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.setQuickActionsDisplayMode("hidden"));
  mocks.buttons = [{ id: "archive", action: { type: "archive" } }];
  render(<TestTile />);

  const link = screen.getByRole("link", { name: "File 42" });
  expect(link.getAttribute("href")).toBe("/review/results/right/42");
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
  fireEvent.contextMenu(link);
  expect(await screen.findByRole("menuitem", { name: "Ratings" })).toBeTruthy();
});

test.each([
  ["footer-below", "footer-below-combined"],
  ["hover-overlay-bottom", "hover-overlay-bottom-combined"],
  ["overlay-bottom", "overlay-bottom-combined"],
] as const)(
  "%s switches between split actions and its combined variant",
  async (split, combined) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setQuickActionsDisplayMode(split));
    mocks.primary.mockReturnValue({ type: "open" });
    mocks.buttons = [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ];
    render(<TestTile surface="gallery" />);
    expect(
      screen.getByRole("link", { name: "Open details for File 42" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Archive for File 42" }),
    ).toBeTruthy();

    act(() => actions.setQuickActionsDisplayMode(combined));
    expect(
      screen.queryByRole("link", { name: "Open details for File 42" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Archive for File 42" }),
    ).toBeNull();
    const trigger = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
    fireEvent.click(trigger);
    const open = await screen.findByRole("menuitem", { name: "Open details" });
    expect(open.getAttribute("href")).toBe("/review/results/right/42");
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent),
    ).toEqual(["Open details", "Archive"]);

    act(() => actions.setQuickActionsDisplayMode(split));
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(
      screen.getByRole("link", { name: "Open details for File 42" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "More actions for File 42" }),
    ).toBeNull();
  },
);

test.each([0, 1])(
  "combined footer shows a bolt button only with assigned actions (%s)",
  async (count) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setQuickActionsDisplayMode("footer-below-combined"));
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

test.each(["footer-strip-combined", "button-combined"] as const)(
  "%s always combines actions, including a lone action",
  async (mode) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setQuickActionsDisplayMode(mode));
    const empty = render(<TestTile surface="gallery" width={24} />);
    expect(
      screen.queryByRole("button", { name: "More actions for File 42" }),
    ).toBeNull();
    empty.unmount();

    mocks.buttons = [{ id: "archive", action: { type: "archive" } }];
    const single = render(<TestTile surface="gallery" width={24} />);
    expect(
      screen.queryByRole("button", { name: "Archive for File 42" }),
    ).toBeNull();
    const singleTrigger = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(singleTrigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
    fireEvent.click(singleTrigger);
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledOnce();
    single.unmount();

    mocks.buttons = [
      ...mocks.buttons,
      { id: "open", action: { type: "open" } },
    ];
    render(<TestTile surface="gallery" width={24} />);
    expect(
      screen.queryByRole("button", { name: "Archive for File 42" }),
    ).toBeNull();
    const trigger = screen.getByRole("button", {
      name: "More actions for File 42",
    });
    expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
    fireEvent.click(trigger);
    expect(
      (
        await screen.findByRole("menuitem", { name: "Open details" })
      ).getAttribute("href"),
    ).toBe("/review/results/right/42");
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledTimes(2);
  },
);

test("strip only exposes its combined menu while the file-info strip is shown", async () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.setQuickActionsDisplayMode("footer-strip-combined"));
  mocks.buttons = [{ id: "open", action: { type: "open" } }];
  const { rerender } = render(
    <TestTile surface="gallery" showFooter={false} />,
  );
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
  rerender(<TestTile surface="gallery" />);
  const trigger = screen.getByRole("button", {
    name: "More actions for File 42",
  });
  expect(trigger.querySelector(".tabler-icon-bolt")).not.toBeNull();
  fireEvent.click(trigger);
  expect(
    (
      await screen.findByRole("menuitem", { name: "Open details" })
    ).getAttribute("href"),
  ).toBe("/review/results/right/42");
});

test("hidden closes quick actions while preserving the primary and right-click actions", async () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.setQuickActionsDisplayMode("button-combined"));
  mocks.primary.mockReturnValue({ type: "open" });
  mocks.secondary.mockReturnValue({ type: "contextMenu" });
  mocks.buttons = [{ id: "archive", action: { type: "archive" } }];
  render(<TestTile surface="gallery" />);
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  await screen.findByRole("menuitem", { name: "Archive" });

  act(() => actions.setQuickActionsDisplayMode("hidden"));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(
    screen.queryByRole("button", { name: "More actions for File 42" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Archive for File 42" }),
  ).toBeNull();
  const primary = screen.getByRole("link", { name: "File 42" });
  expect(primary.getAttribute("href")).toBe("/review/results/right/42");
  fireEvent.contextMenu(primary);
  expect(await screen.findByRole("menuitem", { name: "Ratings" })).toBeTruthy();
});

test.each(["primary", "secondary"] as const)(
  "opens only quick actions through the %s binding while retaining the other context-menu binding",
  async (binding) => {
    mocks.primary.mockReturnValue({
      type: binding === "primary" ? "quickActions" : "contextMenu",
    });
    mocks.secondary.mockReturnValue({
      type: binding === "secondary" ? "quickActions" : "contextMenu",
    });
    mocks.buttons = [
      { id: "open", action: { type: "open" } },
      { id: "archive", action: { type: "archive" } },
    ];
    render(<TestTile surface="gallery" />);
    const primary = screen.getByRole("button", { name: "File 42" });
    if (binding === "primary") {
      primary.focus();
      fireEvent.click(primary, { detail: 0 });
    } else {
      fireEvent.contextMenu(primary);
    }
    const open = await screen.findByRole("menuitem", { name: "Open details" });
    expect(open.getAttribute("href")).toBe("/review/results/right/42");
    expect(screen.queryByRole("menuitem", { name: "Ratings" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Archive" }));
    expect(mocks.archive).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());

    if (binding === "primary") {
      fireEvent.contextMenu(primary);
    } else {
      fireEvent.click(primary);
    }
    expect(
      await screen.findByRole("menuitem", { name: "Ratings" }),
    ).toBeTruthy();
  },
);

test.each(["hidden", "footer-strip-combined"] as const)(
  "opens quick actions without a full context menu or visible controls in %s mode",
  async (mode) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    act(() => actions.setQuickActionsDisplayMode(mode));
    mocks.primary.mockReturnValue({ type: "quickActions" });
    mocks.secondary.mockReturnValue({ type: "quickActions" });
    mocks.buttons = [{ id: "open", action: { type: "open" } }];
    render(<TestTile surface="gallery" showFooter={false} />);
    expect(
      screen.queryByRole("button", { name: "More actions for File 42" }),
    ).toBeNull();
    const primary = screen.getByRole("button", { name: "File 42" });
    fireEvent.click(primary);
    expect(
      await screen.findByRole("menuitem", { name: "Open details" }),
    ).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(primary));
    fireEvent.contextMenu(primary);
    expect(
      await screen.findByRole("menuitem", { name: "Open details" }),
    ).toBeTruthy();
  },
);

test("explains an empty quick-actions menu", async () => {
  mocks.primary.mockReturnValue({ type: "quickActions" });
  mocks.secondary.mockReturnValue({ type: "none" });
  render(<TestTile surface="gallery" />);
  fireEvent.click(screen.getByRole("button", { name: "File 42" }));
  expect(
    (
      await screen.findByRole("menuitem", {
        name: "No quick actions configured",
      })
    ).getAttribute("aria-disabled"),
  ).toBe("true");
});

test.each(["primary", "secondary", "button"] as const)(
  "opens service-only rating controls from %s without applying a rating",
  async (source) => {
    const action = { type: "ratingMenu", serviceKey: "likes" } as const;
    if (source === "primary") mocks.primary.mockReturnValue(action);
    if (source === "secondary") mocks.secondary.mockReturnValue(action);
    if (source === "button") mocks.buttons = [{ id: "rate", action }];
    render(<TestTile surface="gallery" />);
    const trigger = screen.getByRole("button", {
      name:
        source === "button" ? "Pick Favourites rating for File 42" : "File 42",
    });
    act(() => trigger.focus());
    if (source === "secondary") fireEvent.contextMenu(trigger);
    else fireEvent.click(trigger);

    const like = await screen.findByRole("menuitem", { name: "Like" });
    expect(screen.queryByRole("menuitem", { name: "Favourites" })).toBeNull();
    expect(mocks.setRating).not.toHaveBeenCalled();
    expect(mocks.archive).not.toHaveBeenCalled();
    act(() => like.focus());
    fireEvent.keyDown(like, { key: "ArrowRight" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("menuitem", { name: "Remove dislike" }),
      ),
    );
    fireEvent.keyDown(
      screen.getByRole("menuitem", { name: "Remove dislike" }),
      { key: "ArrowLeft" },
    );
    await waitFor(() => expect(document.activeElement).toBe(like));
    fireEvent.keyDown(like, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(mocks.setRating).not.toHaveBeenCalled();
  },
);

test.each([
  "combined",
  "overflow",
  "context",
  "quickActions",
  "filmstrip",
] as const)(
  "chooses a rating for its configured service from the %s menu",
  async (source) => {
    mocks.buttons = [
      { id: "rate", action: { type: "ratingMenu", serviceKey: "likes" } },
    ];
    if (source === "combined") {
      const actions = renderHook(useGallerySettingsActions).result.current;
      act(() => actions.setQuickActionsDisplayMode("button-combined"));
    } else if (source === "overflow") {
      mocks.buttons.push({ id: "open", action: { type: "open" } });
    } else if (source === "context") {
      mocks.secondary.mockReturnValue({ type: "contextMenu" });
    } else if (source === "quickActions") {
      mocks.primary.mockReturnValue({ type: "quickActions" });
    }
    render(
      <TestTile
        surface={source === "filmstrip" ? "filmstrip" : "gallery"}
        width={source === "overflow" ? 44 : 200}
      />,
    );
    if (source === "context") {
      fireEvent.contextMenu(screen.getByRole("button", { name: "File 42" }));
    } else {
      fireEvent.click(
        screen.getByRole("button", {
          name:
            source === "quickActions" ? "File 42" : "More actions for File 42",
        }),
      );
    }
    const service = await screen.findByRole("menuitem", {
      name: "Pick Favourites rating",
    });
    act(() => service.focus());
    fireEvent.keyDown(service, { key: "ArrowRight" });
    const like = await screen.findByRole("menuitem", { name: "Like" });
    expect(mocks.setRating).not.toHaveBeenCalled();
    fireEvent.click(like);
    expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith(
      { type: "set", serviceKey: "likes", value: true },
      42,
    );
    expect(mocks.archive).not.toHaveBeenCalled();
  },
);

test.each(["contextMenu", "quickActions"] as const)(
  "keeps horizontal navigation inside the root %s menu",
  async (type) => {
    mocks.primary.mockReturnValue({ type });
    mocks.secondary.mockReturnValue({ type });
    mocks.buttons = [{ id: "open", action: { type: "open" } }];
    render(<TestTile surface="gallery" />);
    const primary = screen.getByRole("button", { name: "File 42" });
    fireEvent.click(primary);
    const item = await screen.findByRole("menuitem", { name: "Open details" });
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      act(() => item.focus());
      fireEvent.keyDown(item, { key });
      expect(document.activeElement).toBe(item);
      expect(primary.getAttribute("aria-expanded")).toBe("true");
    }

    fireEvent.keyDown(item, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(primary));
  },
);
