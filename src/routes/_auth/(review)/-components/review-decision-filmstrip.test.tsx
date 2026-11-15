// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewDecisionFilmstrip } from "./review-decision-filmstrip";
import type { ComponentProps } from "react";
import type * as Router from "@tanstack/react-router";
import type { ThumbnailGalleryItemPrimaryAction } from "@/components/thumbnail-gallery/thumbnail-gallery-item-frame";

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
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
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
  useGalleryEnableHoverZoom: () => true,
  useGalleryEntryDuration: () => 0,
  useGalleryHorizontalGap: () => 8,
  useGalleryHoverZoomDuration: () => 0,
  useGalleryImageBackground: () => "average",
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailPrimaryAction: () => ({ type: "open" }),
  useThumbnailSecondaryAction: () => ({ type: "none" }),
}));
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery-item-frame", () => ({
  ThumbnailGalleryItemFrame: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ThumbnailGalleryItemPrimaryAction: ({
    fileLink,
  }: ComponentProps<typeof ThumbnailGalleryItemPrimaryAction>) => (
    <a
      data-testid="file-link"
      data-route={fileLink.to}
      data-params={JSON.stringify(fileLink.params)}
    >
      File
    </a>
  ),
  ThumbnailGalleryItemVisual: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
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

afterEach(cleanup);
test.each(["left", "right", "up", "down"] as const)(
  "opens the %s result filmstrip in its contextual viewer",
  (direction) => {
    render(<ReviewDecisionFilmstrip direction={direction} fileIds={[42]} />);
    const link = screen.getByTestId("file-link");
    expect(link.getAttribute("data-route")).toBe(
      "/review/results/$direction/$fileId",
    );
    expect(JSON.parse(link.getAttribute("data-params") ?? "{}")).toEqual({
      direction,
      fileId: "42",
    });
  },
);
