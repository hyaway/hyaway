// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ReviewDecisionFilmstrip } from "./review-decision-filmstrip";
import type { ComponentProps } from "react";
import type * as Router from "@tanstack/react-router";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import type { ThumbnailGalleryItemPrimaryAction } from "@/components/thumbnail-gallery/thumbnail-gallery-item-frame";
import type {
  ThumbnailAction,
  ThumbnailActionBinding,
} from "@/stores/thumbnail-interaction-settings-store";

const preferences = vi.hoisted(
  (): {
    primaryAction: ThumbnailAction;
    secondaryAction: ThumbnailAction;
    buttons: Array<ThumbnailActionBinding>;
    enableHoverZoom: boolean;
  } => ({
    primaryAction: { type: "open" },
    secondaryAction: { type: "none" },
    buttons: [],
    enableHoverZoom: true,
  }),
);

vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useElementScrollRestoration: () => undefined,
}));
vi.mock("@tanstack/react-virtual", () => ({
  useVirtualizer: () => ({
    getVirtualItems: () => [{ index: 0, key: 0, start: 0 }],
    getTotalSize: () => 200,
    measure: vi.fn(),
    scrollToIndex: vi.fn(),
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", async (original) => ({
  ...(await original<typeof ManagementQueries>()),
  useInfiniteGetFilesMetadata: () => ({
    data: { pages: [{ metadata: [{ file_id: 42, width: 640, height: 480 }] }] },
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
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailSecondaryAction: () => preferences.secondaryAction,
  useThumbnailPrimaryAction: () => preferences.primaryAction,
  useThumbnailActionButtons: () => preferences.buttons,
  useThumbnailActionBindings: () => [
    { id: "primary", trigger: "primary", action: preferences.primaryAction },
    {
      id: "secondary",
      trigger: "secondary",
      action: preferences.secondaryAction,
    },
    ...preferences.buttons,
  ],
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
    contextMenu,
  }: ComponentProps<typeof ThumbnailGalleryItemPrimaryAction>) => (
    <a
      data-testid="file-link"
      data-route={fileLink.to}
      data-width={width}
      data-params={JSON.stringify(fileLink.params)}
      data-primary-action={primaryAction?.type}
      data-secondary-action={secondaryAction?.type}
      data-button-actions={JSON.stringify(buttons)}
      data-has-menu={Boolean(contextMenu)}
    >
      File
    </a>
  ),
  ThumbnailGalleryItemVisual: ({
    children,
    hoverZoom,
  }: {
    children: React.ReactNode;
    hoverZoom?: string;
  }) => (
    <div data-testid="visual" data-hover-zoom={hoverZoom}>
      {children}
    </div>
  ),
}));
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-item-content",
  () => ({
    ThumbnailGalleryItemContent: () => null,
  }),
);
vi.mock(
  "@/components/thumbnail-gallery/thumbnail-gallery-item-context-menu",
  () => ({
    ThumbnailGalleryItemContextMenu: () => null,
  }),
);
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery-context", () => ({
  ThumbnailGalleryItemContextRoot: ({
    children,
  }: {
    children: React.ReactNode;
  }) => children,
}));

beforeEach(() => {
  preferences.primaryAction = { type: "open" };
  preferences.secondaryAction = { type: "none" };
  preferences.buttons = [];
  preferences.enableHoverZoom = true;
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

test("shares thumbnail action preferences without disabling hover zoom", () => {
  preferences.primaryAction = { type: "contextMenu" };
  preferences.buttons = [
    { id: "menu", trigger: "button", action: { type: "contextMenu" } },
    { id: "open", trigger: "button", action: { type: "open" } },
  ];
  preferences.enableHoverZoom = true;
  render(<ReviewDecisionFilmstrip direction="right" fileIds={[42]} />);

  const primary = screen.getByTestId("file-link");
  expect(primary.getAttribute("data-primary-action")).toBe("contextMenu");
  expect(
    JSON.parse(primary.getAttribute("data-button-actions") ?? "[]"),
  ).toEqual(preferences.buttons);
  expect(primary.getAttribute("data-has-menu")).toBe("true");
  expect(screen.getByTestId("visual").getAttribute("data-hover-zoom")).toBe(
    "image",
  );
});
