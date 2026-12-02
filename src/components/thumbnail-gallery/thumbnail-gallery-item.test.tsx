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
import { AnimatePresence } from "motion/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IconArchive } from "@tabler/icons-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FileMetadataSchema } from "@/integrations/hydrus-api/models";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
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
import { ThumbnailGalleryItem } from "./thumbnail-gallery-item";
import type * as Router from "@tanstack/react-router";

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => vi.fn(),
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
      href={to.replace("$fileId", params?.fileId ?? "")}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        event.preventDefault();
      }}
    />
  ),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({ infoMode: "filesize" }),
}));

vi.mock("./thumbnail-gallery-item-content", () => ({
  ThumbnailGalleryItemContent: ({
    showFooter,
    reservedActionFooterHeight,
  }: {
    showFooter: boolean;
    reservedActionFooterHeight: number;
  }) => (
    <div
      data-testid="pixels"
      data-show-footer={showFooter}
      data-reserved-action-footer-height={reservedActionFooterHeight}
    />
  ),
}));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  useFileItemActions: () => ({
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

let client: QueryClient;

beforeEach(() => {
  client = new QueryClient();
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
afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

function renderItem(
  props: Partial<React.ComponentProps<typeof ThumbnailGalleryItem>> = {},
) {
  render(
    <QueryClientProvider client={client}>
      <ThumbnailGalleryItem
        item={item}
        virtualRow={{ lane: 0, index: 0, start: 0 }}
        laneStride={632 / 3}
        width={200}
        height={150}
        scrollMargin={0}
        {...props}
      />
    </QueryClientProvider>,
  );
}

function galleryWithPresence(
  fileIds: Array<number>,
  hiddenFileIds: Array<number>,
  durationMs = 120,
  setLinkRef?: (element: HTMLElement | null, itemIndex: number) => void,
) {
  return (
    <QueryClientProvider client={client}>
      <ul>
        <AnimatePresence
          initial={false}
          custom={{ hiddenFileIdSet: new Set(hiddenFileIds), durationMs }}
        >
          {fileIds.map((fileId, index) => (
            <ThumbnailGalleryItem
              key={fileId}
              item={{ ...item, file_id: fileId }}
              virtualRow={{ lane: index, index, start: 0 }}
              laneStride={208}
              width={200}
              height={150}
              scrollMargin={0}
              setLinkRef={setLinkRef}
            />
          ))}
        </AnimatePresence>
      </ul>
    </QueryClientProvider>
  );
}

test("hidden cards fade while survivors reflow and immediately leave keyboard navigation", async () => {
  const setLinkRef = vi.fn();
  const { rerender } = render(
    galleryWithPresence([42, 43], [], 120, setLinkRef),
  );
  const [removed, survivor] = screen.getAllByRole("listitem");
  const survivorTransform = survivor.style.transform;

  rerender(galleryWithPresence([43], [42], 120, setLinkRef));

  expect(removed.isConnected).toBe(true);
  expect(removed.hasAttribute("inert")).toBe(true);
  expect(removed.getAttribute("aria-hidden")).toBe("true");
  expect(removed.querySelector("a")?.tabIndex).toBe(-1);
  expect(screen.queryByRole("link", { name: "File 42, image" })).toBeNull();
  expect(screen.getByRole("listitem")).toBe(survivor);
  expect(survivor.style.transform).not.toBe(survivorTransform);
  expect(setLinkRef).toHaveBeenCalledWith(null, 0);

  const registrationCalls = setLinkRef.mock.calls.length;
  await waitFor(() => expect(removed.isConnected).toBe(false));
  expect(setLinkRef.mock.calls).toHaveLength(registrationCalls);
});

test.each([
  { reason: "virtualization", hiddenFileIds: [], durationMs: 120 },
  { reason: "disabled animations", hiddenFileIds: [42], durationMs: 0 },
])(
  "removes cards without a fade for $reason",
  async ({ hiddenFileIds, durationMs }) => {
    const { rerender } = render(galleryWithPresence([42], [], durationMs));
    const removed = screen.getByRole("listitem");

    rerender(galleryWithPresence([], hiddenFileIds, durationMs));

    await waitFor(() => expect(removed.isConnected).toBe(false), {
      timeout: 100,
    });
  },
);

test("showing a hidden card during its exit restores the same interactive tile", async () => {
  const { rerender } = render(galleryWithPresence([42], []));
  const tile = screen.getByRole("listitem");

  rerender(galleryWithPresence([], [42]));
  expect(tile.isConnected).toBe(true);
  rerender(galleryWithPresence([42], []));

  expect(screen.getByRole("listitem")).toBe(tile);
  expect(tile.hasAttribute("inert")).toBe(false);
  expect(screen.getByRole("link", { name: "File 42, image" }).tabIndex).toBe(0);
  await waitFor(() =>
    expect(tile.firstElementChild?.getAttribute("style")).toContain(
      "opacity: 1",
    ),
  );
});

test("hands the thumbnail's metadata object directly to the file cache when opened", () => {
  renderItem();
  expect(getCachedSingleFileMetadata(client, 42)).toBeUndefined();
  fireEvent.click(screen.getByRole("link", { name: "File 42, image" }));
  expect(getCachedSingleFileMetadata(client, 42)).toBe(item);
});

test("reflow moves toward its destination without overshooting or reversing", () => {
  renderItem();
  const easing = screen
    .getByRole("listitem")
    .className.match(/ease-\[cubic-bezier\(([^)]+)\)\]/);
  if (!easing) throw new Error("Gallery reflow easing not found");
  const [, y1, , y2] = easing[1].split(",").map(Number);
  let previousProgress = 0;

  for (let step = 0; step <= 100; step++) {
    const t = step / 100;
    const progress =
      3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3;
    expect(progress).toBeGreaterThanOrEqual(previousProgress);
    expect(progress).toBeLessThanOrEqual(1);
    previousProgress = progress;
  }
});

test("successive lane moves use the same configured reflow duration", () => {
  const tileAtLane = (lane: number) => (
    <QueryClientProvider client={client}>
      <ThumbnailGalleryItem
        item={item}
        virtualRow={{ lane, index: 0, start: 0 }}
        laneStride={208}
        width={200}
        height={150}
        scrollMargin={0}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(tileAtLane(0));
  const durationMultiplier = () =>
    Number(
      screen
        .getByRole("listitem")
        .style.getPropertyValue("--reflow-duration-multiplier") || 1,
    );
  const initialDurationMultiplier = durationMultiplier();

  for (const lane of [3, 0, 1]) {
    rerender(tileAtLane(lane));
    expect(durationMultiplier()).toBe(initialDurationMultiplier);
  }
});

test.each([
  [undefined, 1, 287],
  [0, 1, 287],
  [NaN, 1, 287],
  [Infinity, 1, 287],
  [-1, 1, 287],
  [1.25, 0.8, 287.2],
  [2, 0.5, 287.5],
])(
  "snaps both offsets and height with DPR %s",
  (ratio, step, snappedHeight) => {
    vi.stubGlobal("devicePixelRatio", ratio);
    renderItem({
      virtualRow: { lane: 1, index: 4, start: 312.37 },
      scrollMargin: 10,
      height: 287.3,
    });
    const tile = screen.getByRole("listitem");
    // jsdom simplifies CSS round() to calc().
    expect(tile.style.height).toBe(`calc(${snappedHeight}px)`);
    expect(tile.style.transform).toBe(
      `translate(round(nearest, ${632 / 3}px, ${step}px), calc(round(nearest, 312.37px, ${step}px) - 10px))`,
    );
  },
);

test.each(["footer-below", "hover-overlay-bottom", "overlay-bottom"] as const)(
  "keeps %s controls full-width and stationary with image-only hover zoom",
  (mode) => {
    const actions = renderHook(useGallerySettingsActions).result.current;
    const interactions = renderHook(useQuickActions).result.current;
    act(() => actions.setQuickActionsDisplayMode(mode));
    renderItem();

    expect(screen.getByRole("link", { name: "File 42, image" })).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(
      screen
        .getByTestId("pixels")
        .parentElement?.getAttribute("data-hover-zoom"),
    ).toBe("image");

    act(() => interactions.addButton({ type: "archive" }));
    expect(
      screen.getByRole("button", {
        name: "Archive / Unarchive for File 42, image",
      }),
    ).toBeTruthy();
    expect(
      screen
        .getByTestId("pixels")
        .parentElement?.getAttribute("data-hover-zoom"),
    ).toBe("image");
    const more = screen.getByRole("button", {
      name: "Archive / Unarchive for File 42, image",
    });
    expect(more.parentElement?.classList.contains("bottom-6")).toBe(true);
    expect(more.parentElement?.getAttribute("data-appearance")).toBe(mode);
    expect(screen.getByTestId("pixels").parentElement?.contains(more)).toBe(
      false,
    );

    act(() => actions.setShowFooter(false));
    expect(more.parentElement?.classList.contains("bottom-0")).toBe(true);
    expect(more.parentElement?.classList.contains("bottom-6")).toBe(false);

    const buttons = renderHook(useQuickActionButtons).result.current;
    act(() => interactions.removeButton(buttons[0].id));
    expect(
      screen
        .getByTestId("pixels")
        .parentElement?.getAttribute("data-hover-zoom"),
    ).toBe("image");
  },
);

test("disables image hover zoom when the gallery setting is off", () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  act(() => actions.setEnableHoverZoom(false));
  renderItem();

  expect(
    screen.getByTestId("pixels").parentElement?.hasAttribute("data-hover-zoom"),
  ).toBe(false);
});

test("puts strip metadata inside its touch-sized button and releases space when hidden", async () => {
  const actions = renderHook(useGallerySettingsActions).result.current;
  const quick = renderHook(useQuickActions).result.current;
  act(() => {
    actions.setQuickActionsDisplayMode("footer-strip-combined");
    quick.addButton({ type: "archive" });
  });
  renderItem();

  const button = screen.getByRole("button", {
    name: "More actions for File 42, image",
  });
  expect(button.contains(screen.getByLabelText(/^File size:/))).toBe(true);
  expect(screen.getByTestId("pixels").getAttribute("data-show-footer")).toBe(
    "false",
  );
  expect(
    screen
      .getByTestId("pixels")
      .getAttribute("data-reserved-action-footer-height"),
  ).toBe("44");
  fireEvent.click(button);
  expect(
    await screen.findByRole("menuitem", { name: "Archive / Unarchive" }),
  ).toBeTruthy();
  expect(button.contains(screen.getByLabelText(/^File size:/))).toBe(true);

  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  act(() => actions.setShowFooter(false));
  expect(
    screen.queryByRole("button", { name: "More actions for File 42, image" }),
  ).toBeNull();
  expect(
    screen
      .getByTestId("pixels")
      .getAttribute("data-reserved-action-footer-height"),
  ).toBe("0");

  const buttons = renderHook(useQuickActionButtons).result.current;
  act(() => {
    actions.setShowFooter(true);
    quick.removeButton(buttons[0].id);
  });
  expect(screen.getByTestId("pixels").getAttribute("data-show-footer")).toBe(
    "true",
  );
  expect(
    screen
      .getByTestId("pixels")
      .getAttribute("data-reserved-action-footer-height"),
  ).toBe("0");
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
    await screen.findAllByRole("menuitem", { name: "Open details" }),
  ).toHaveLength(2);
  expect(screen.getByTestId("pixels").closest("[data-menu-open]")).toBeTruthy();
});
