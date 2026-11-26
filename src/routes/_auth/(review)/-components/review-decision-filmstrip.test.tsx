// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ReviewDecisionFilmstrip } from "./review-decision-filmstrip";
import type { ComponentProps } from "react";
import type * as Router from "@tanstack/react-router";
import type * as ReactVirtual from "@tanstack/react-virtual";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import type { ThumbnailGalleryItemPrimaryAction } from "@/components/thumbnail-gallery/thumbnail-gallery-item-frame";
import type { ThumbnailGalleryItemContent } from "@/components/thumbnail-gallery/thumbnail-gallery-item-content";
import type { GalleryQuickActionsDisplayMode } from "@/stores/gallery-settings-store";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { QuickActionButton } from "@/lib/quick-actions";

const preferences = vi.hoisted(
  (): {
    primaryAction: ThumbnailAction;
    secondaryAction: ThumbnailAction;
    buttons: Array<QuickActionButton>;
    enableHoverZoom: boolean;
    displayMode: GalleryQuickActionsDisplayMode;
    width: number;
    height: number;
    fileIds: Array<number>;
  } => ({
    primaryAction: { type: "open" },
    secondaryAction: { type: "none" },
    buttons: [],
    enableHoverZoom: true,
    displayMode: "hover-overlay-bottom",
    width: 640,
    height: 480,
    fileIds: [42],
  }),
);

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useElementScrollRestoration: () => undefined,
}));
vi.mock("@tanstack/react-virtual", () => ({
  useVirtualizer: (
    options: Parameters<typeof ReactVirtual.useVirtualizer>[0],
  ) => ({
    getVirtualItems: () =>
      Array.from({ length: options.count }, (_, index) => ({
        index,
        key: options.getItemKey?.(index) ?? index,
        start: index * 200,
      })),
    getTotalSize: () => 200,
    measure: vi.fn(),
    scrollToIndex: vi.fn(),
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", async (original) => ({
  ...(await original<typeof ManagementQueries>()),
  useInfiniteGetFilesMetadata: () => ({
    data: {
      pages: [
        {
          metadata: preferences.fileIds.map((fileId) => ({
            file_id: fileId,
            width: preferences.width,
            height: preferences.height,
            mime: "image/png",
            size: 1024,
          })),
        },
      ],
    },
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useThumbnailDimensions: () => ({ width: 200, height: 200 }),
}));
vi.mock("@/stores/gallery-settings-store", () => ({
  useGalleryEnableHoverZoom: () => preferences.enableHoverZoom,
  useGalleryEntryDuration: () => 0,
  useGalleryHorizontalGap: () => 8,
  useGalleryHoverZoomDuration: () => 0,
  useGalleryImageBackground: () => "average",
  useGalleryQuickActionsDisplayMode: () => preferences.displayMode,
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailSecondaryAction: () => preferences.secondaryAction,
  useThumbnailPrimaryAction: () => preferences.primaryAction,
  useThumbnailActionBindings: () => ({
    primary: preferences.primaryAction,
    secondary: preferences.secondaryAction,
  }),
}));
vi.mock("@/stores/quick-actions-store", () => ({
  useQuickActionButtons: () => preferences.buttons,
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery-item-frame", () => ({
  ThumbnailGalleryItemFrame: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ThumbnailGalleryItemPrimaryAction: ({
    fileLink,
    width,
    primaryAction,
    secondaryAction,
    buttons,
    displayMode,
    contextMenu,
    stripContent,
  }: ComponentProps<typeof ThumbnailGalleryItemPrimaryAction>) => (
    <a
      data-testid="file-link"
      data-route={fileLink.to}
      data-width={width}
      data-params={JSON.stringify(fileLink.params)}
      data-primary-action={primaryAction?.type}
      data-secondary-action={secondaryAction?.type}
      data-button-actions={JSON.stringify(buttons)}
      data-display-mode={displayMode}
      data-has-menu={Boolean(contextMenu)}
    >
      File
      {stripContent}
    </a>
  ),
  ThumbnailGalleryItemVisual: ({
    children,
    hoverZoom,
  }: {
    children: React.ReactNode;
    hoverZoom?: boolean;
  }) => (
    <div data-testid="visual" data-hover-zoom={hoverZoom ? "image" : undefined}>
      {children}
    </div>
  ),
}));
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-item-content",
  () => ({
    ThumbnailGalleryItemContent: ({
      showFooter,
      reservedActionFooterHeight,
    }: ComponentProps<typeof ThumbnailGalleryItemContent>) => (
      <div
        data-testid="content"
        data-show-footer={showFooter}
        data-reserved-action-footer-height={reservedActionFooterHeight}
      />
    ),
  }),
);
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-item-context-menu",
  () => ({
    ThumbnailGalleryItemContextMenu: () => null,
  }),
);
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({ infoMode: "filesize" }),
  ThumbnailGalleryItemContextRoot: ({
    children,
  }: {
    children: React.ReactNode;
  }) => children,
}));
vi.mock("@/components/thumbnail-gallery/thumbnail-actions-provider", () => ({
  ThumbnailActionsProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  useFileItemActions: () => ({}),
}));

beforeEach(() => {
  preferences.primaryAction = { type: "open" };
  preferences.secondaryAction = { type: "none" };
  preferences.buttons = [];
  preferences.enableHoverZoom = true;
  preferences.displayMode = "hover-overlay-bottom";
  preferences.width = 640;
  preferences.height = 480;
  preferences.fileIds = [42];
});
afterEach(cleanup);
test.each(["left", "right", "up", "down"] as const)(
  "opens the %s result filmstrip in its contextual viewer",
  (direction) => {
    render(<ReviewDecisionFilmstrip direction={direction} fileIds={[42]} />);
    const link = screen.getByTestId("file-link");
    expect(link.getAttribute("data-width")).toBe("235");
    expect(link.getAttribute("data-route")).toBe(
      "/review/results/$direction/$fileId",
    );

    expect(JSON.parse(link.getAttribute("data-params") ?? "{}")).toEqual({
      direction,
      fileId: "42",
    });
  },
);

test("keeps fixed filmstrip actions and puts configured buttons in one menu", () => {
  preferences.primaryAction = { type: "contextMenu" };
  preferences.secondaryAction = { type: "none" };
  preferences.buttons = [
    { id: "archive", action: { type: "archive" } },
    { id: "open", action: { type: "open" } },
  ];
  preferences.enableHoverZoom = true;
  render(<ReviewDecisionFilmstrip direction="right" fileIds={[42]} />);

  const primary = screen.getByTestId("file-link");
  expect(primary.getAttribute("data-primary-action")).toBe("open");
  expect(primary.getAttribute("data-secondary-action")).toBe("contextMenu");
  expect(primary.getAttribute("data-display-mode")).toBe(
    "hover-overlay-bottom-combined",
  );
  expect(
    JSON.parse(primary.getAttribute("data-button-actions") ?? "[]"),
  ).toEqual(preferences.buttons);
  expect(primary.getAttribute("data-has-menu")).toBe("true");
  expect(screen.getByTestId("visual").getAttribute("data-hover-zoom")).toBe(
    "image",
  );
});

test.each([
  ["footer-below", "footer-below-combined", 44, true, 176],
  ["footer-below-combined", "footer-below-combined", 44, true, 176],
  ["hover-overlay-bottom", "hover-overlay-bottom-combined", 0, true, 235],
  [
    "hover-overlay-bottom-combined",
    "hover-overlay-bottom-combined",
    0,
    true,
    235,
  ],
  ["overlay-bottom", "overlay-bottom-combined", 0, true, 235],
  ["overlay-bottom-combined", "overlay-bottom-combined", 0, true, 235],
  ["footer-strip-combined", "footer-strip-combined", 44, false, 208],
  ["button-combined", "button-combined", 0, true, 235],
  ["hidden", "hidden", 0, true, 235],
] as const)(
  "renders filmstrip %s as %s with matching image space",
  (mode, expectedMode, reservedHeight, showFooter, width) => {
    preferences.displayMode = mode;
    preferences.buttons = [{ id: "open", action: { type: "open" } }];
    render(<ReviewDecisionFilmstrip direction="right" fileIds={[42]} />);

    const primary = screen.getByTestId("file-link");
    const content = screen.getByTestId("content");
    expect(primary.getAttribute("data-display-mode")).toBe(expectedMode);
    expect(primary.getAttribute("data-width")).toBe(String(width));
    expect(content.getAttribute("data-reserved-action-footer-height")).toBe(
      String(reservedHeight),
    );
    expect(content.getAttribute("data-show-footer")).toBe(String(showFooter));
    if (mode === "footer-strip-combined") {
      expect(primary.contains(screen.getByLabelText(/^File size:/))).toBe(true);
    }
    if (mode === "hidden") {
      expect(primary.getAttribute("data-button-actions")).toBe("[]");
    }
  },
);

test("reclaims a below-image action footer when its last action is removed", () => {
  preferences.displayMode = "footer-below";
  preferences.buttons = [{ id: "open", action: { type: "open" } }];
  const view = render(
    <ReviewDecisionFilmstrip direction="right" fileIds={[42]} />,
  );
  expect(screen.getByTestId("file-link").getAttribute("data-width")).toBe(
    "176",
  );

  preferences.buttons = [];
  view.rerender(<ReviewDecisionFilmstrip direction="right" fileIds={[42]} />);
  expect(screen.getByTestId("file-link").getAttribute("data-width")).toBe(
    "235",
  );
  expect(
    screen
      .getByTestId("content")
      .getAttribute("data-reserved-action-footer-height"),
  ).toBe("0");
});

test("updates a tile width when its current metadata dimensions change", () => {
  const view = render(
    <ReviewDecisionFilmstrip direction="right" fileIds={[42]} />,
  );
  expect(screen.getByTestId("file-link").getAttribute("data-width")).toBe(
    "235",
  );
  preferences.width = 480;
  view.rerender(<ReviewDecisionFilmstrip direction="right" fileIds={[42]} />);
  expect(screen.getByTestId("file-link").getAttribute("data-width")).toBe(
    "176",
  );
});

test.each([
  { change: "reordered", nextFileIds: [43, 42] },
  { change: "removed", nextFileIds: [43] },
])("preserves file tile identity when files are $change", ({ nextFileIds }) => {
  preferences.fileIds = [42, 43];
  const { rerender } = render(
    <ReviewDecisionFilmstrip direction="right" fileIds={[42, 43]} />,
  );
  const originalTiles = new Map(
    screen
      .getAllByTestId("file-link")
      .map((tile, index) => [preferences.fileIds[index], tile]),
  );

  rerender(<ReviewDecisionFilmstrip direction="right" fileIds={nextFileIds} />);

  const tiles = screen.getAllByTestId("file-link");
  expect(tiles).toHaveLength(nextFileIds.length);
  nextFileIds.forEach((fileId, index) => {
    expect(tiles[index].getAttribute("data-params")).toBe(
      JSON.stringify({ direction: "right", fileId: String(fileId) }),
    );
    expect(tiles[index]).toBe(originalTiles.get(fileId));
  });
});
