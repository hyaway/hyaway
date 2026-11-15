// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
} from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";
import {
  ThumbnailActionActivationProvider,
  ThumbnailItemActionsProvider,
  ThumbnailMenuActionsProvider,
} from "./thumbnail-item-actions-provider";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";

const mocks = vi.hoisted(() => {
  const state: { action: ThumbnailAction } = { action: { type: "archive" } };
  return {
    ...state,
    clearViews: vi.fn(),
    clearViewtime: vi.fn(),
    scratchpad: vi.fn(),
    opening: vi.fn(),
    ratings: vi.fn(),
    tags: vi.fn(),
  };
});

test("the Ratings definition mounts a shared runtime only at service-open activation", () => {
  mocks.action = { type: "ratings" };
  const { client, subscriptions } = createObservedClient();
  const item = {
    file_id: 42,
    mime: "image/png",
    ext: "png",
    filetype_human: "PNG",
    is_inbox: true,
    is_trashed: false,
  };
  const panel = (activation: "onOpen" | "onServiceOpen") => (
    <QueryClientProvider client={client}>
      <ThumbnailItemActionsProvider item={item}>
        <ThumbnailActionActivationProvider
          item={item}
          action={{ type: "ratings" }}
          activation={activation}
        >
          <ThumbnailActionActivationProvider
            item={item}
            action={{ type: "ratings" }}
            activation={activation}
          >
            <span>Rating controls</span>
          </ThumbnailActionActivationProvider>
        </ThumbnailActionActivationProvider>
      </ThumbnailItemActionsProvider>
    </QueryClientProvider>
  );
  const view = render(panel("onOpen"));
  expect(subscriptions()).toBe(0);
  expect(mocks.ratings).not.toHaveBeenCalled();
  view.rerender(panel("onServiceOpen"));
  expect(subscriptions()).toBe(1);
  expect(mocks.ratings).toHaveBeenCalledOnce();
  expect(mocks.clearViews).not.toHaveBeenCalled();
  expect(mocks.scratchpad).not.toHaveBeenCalled();
  expect(mocks.opening).not.toHaveBeenCalled();
  view.rerender(panel("onOpen"));
  expect(subscriptions()).toBe(0);
  view.unmount();
});

test.each(["rating", "tag"] as const)(
  "configured %s actions mount only their mutation family while tiles are visible",
  (type) => {
    mocks.action = { type };
    const view = setup(25);
    expect(view.subscriptions()).toBe(25);
    expect(mocks.ratings.mock.calls.length).toBe(type === "rating" ? 25 : 0);
    expect(mocks.tags.mock.calls.length).toBe(type === "tag" ? 25 : 0);
    expect(mocks.clearViews).not.toHaveBeenCalled();
    expect(mocks.scratchpad).not.toHaveBeenCalled();
    expect(mocks.opening).not.toHaveBeenCalled();
    view.unmount();
    expect(view.subscriptions()).toBe(0);
  },
);

vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailActionBindings: () => [
    { id: "primary", trigger: "primary", action: mocks.action },
    { id: "secondary", trigger: "secondary", action: { type: "contextMenu" } },
  ],
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({ data: { services: {} } }),
  useLocalTagServices: () => ({ localTagServicesByKey: new Map() }),
}));
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useUpdateFileTagsMutation: () => {
    mocks.tags();
    return useMutation({
      mutationKey: ["updateFileTags"],
      mutationFn: vi.fn(),
    });
  },
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => new Set<string>(),
}));
vi.mock("@/integrations/hydrus-api/queries/ratings", () => ({
  useSetRatingMutation: () => {
    mocks.ratings();
    return useMutation({ mutationKey: ["setRating"], mutationFn: vi.fn() });
  },
}));
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({
    infoMode: "filesize",
    readMetadata: () => undefined,
  }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueActions: () => ({ setQueue: vi.fn(), addToQueue: vi.fn() }),
  useReviewQueueRemaining: () => 0,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ isFetched: true, hasPermission: () => true }),
}));
vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useApiVersionQuery: () => ({ data: { version: 999 } }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useFullFileIdUrl: () => {
    mocks.opening();
    return { url: "file-url" };
  },
  useThumbnailUrl: () => ({ url: "thumbnail-url" }),
  useDownloadFileIdUrl: () => "download-url",
}));
vi.mock("@/stores/scratchpad-settings-store", () => ({
  useScratchpadHideSentFiles: () => false,
}));
vi.mock("@/integrations/hydrus-api/queries/manage-pages", () => ({
  useAddFilesToScratchpadMutation: () => {
    mocks.scratchpad();
    return useMutation({
      mutationKey: ["addFilesToScratchpad"],
      mutationFn: vi.fn(),
    });
  },
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", async (original) => {
  const actual = await original<typeof ManagementQueries>();
  return {
    ...actual,
    useClearFileViewsMutation: () => {
      mocks.clearViews();
      return useMutation({
        mutationKey: actual.FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViews,
        mutationFn: vi.fn(),
      });
    },
    useClearFileViewtimeMutation: () => {
      mocks.clearViewtime();
      return useMutation({
        mutationKey: actual.FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViewtime,
        mutationFn: vi.fn(),
      });
    },
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function createObservedClient() {
  const client = new QueryClient();
  const cache = client.getMutationCache();
  const subscribe = cache.subscribe.bind(cache);
  let active = 0;
  vi.spyOn(cache, "subscribe").mockImplementation((listener) => {
    active++;
    const unsubscribe = subscribe(listener);
    return () => {
      active--;
      unsubscribe();
    };
  });
  return { client, subscriptions: () => active };
}

function setup(count: number, openMenu = false) {
  const { client, subscriptions } = createObservedClient();
  const tiles = (showMenu: boolean) => (
    <QueryClientProvider client={client}>
      {Array.from({ length: count }, (_, index) => (
        <ThumbnailItemActionsProvider
          key={index}
          item={{
            file_id: index + 1,
            mime: "image/png",
            ext: "png",
            filetype_human: "PNG",
            is_inbox: true,
            is_trashed: false,
          }}
        >
          <span>Tile</span>
          {showMenu && (
            <ThumbnailMenuActionsProvider
              item={{
                file_id: index + 1,
                mime: "image/png",
                ext: "png",
                filetype_human: "PNG",
                is_inbox: true,
                is_trashed: false,
              }}
            >
              <span>Menu</span>
            </ThumbnailMenuActionsProvider>
          )}
        </ThumbnailItemActionsProvider>
      ))}
    </QueryClientProvider>
  );
  const view = render(tiles(openMenu));
  return {
    ...view,
    subscriptions,
    toggleMenu: (open: boolean) => view.rerender(tiles(open)),
  };
}

test("25 Archive-only tiles mount management without statistics, scratchpad, or opening hooks", () => {
  mocks.action = { type: "archive" };
  const { unmount, subscriptions } = setup(25);
  expect(subscriptions()).toBe(25);
  expect(mocks.clearViews).not.toHaveBeenCalled();
  expect(mocks.clearViewtime).not.toHaveBeenCalled();
  expect(mocks.scratchpad).not.toHaveBeenCalled();
  expect(mocks.opening).not.toHaveBeenCalled();
  expect(mocks.ratings).not.toHaveBeenCalled();
  unmount();
  expect(subscriptions()).toBe(0);
});

test.each(["archive", "clearViews", "scratchpad"] as const)(
  "an open menu adds missing families without duplicating the tile's %s runtime",
  (type) => {
    mocks.action = { type };
    const view = setup(1);
    expect(view.subscriptions()).toBe(1);
    view.toggleMenu(true);
    expect(view.subscriptions()).toBe(3);
    expect(mocks.ratings).not.toHaveBeenCalled();
    view.toggleMenu(false);
    expect(view.subscriptions()).toBe(1);
    view.toggleMenu(true);
    expect(view.subscriptions()).toBe(3);
    view.unmount();
    expect(view.subscriptions()).toBe(0);
  },
);

test.each(["none", "open", "contextMenu", "ratings"] as const)(
  "%s-only tiles mount no command runtime",
  (type) => {
    mocks.action = { type };
    const view = setup(25);
    expect(view.subscriptions()).toBe(0);
    expect(mocks.clearViews).not.toHaveBeenCalled();
    expect(mocks.scratchpad).not.toHaveBeenCalled();
    expect(mocks.opening).not.toHaveBeenCalled();
    view.unmount();
  },
);

test.each(["download", "newReview", "hideFromView"] as const)(
  "%s-only tiles mount no mutation-backed family",
  (type) => {
    mocks.action = { type };
    const view = setup(25);
    expect(view.subscriptions()).toBe(0);
    expect(mocks.clearViews).not.toHaveBeenCalled();
    expect(mocks.scratchpad).not.toHaveBeenCalled();
    expect(mocks.opening.mock.calls.length).toBe(type === "download" ? 25 : 0);
    view.unmount();
  },
);
