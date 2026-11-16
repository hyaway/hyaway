// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { memo } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  ThumbnailActionsProvider,
  useThumbnailItemActions,
} from "./thumbnail-action-executor";
import { ThumbnailGalleryItemContextRoot } from "./thumbnail-gallery-context";
import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import type * as Router from "@tanstack/react-router";
import type { ThumbnailItemActionData } from "./thumbnail-action-executor";
import { ServiceType } from "@/integrations/hydrus-api/models";
import {
  getCachedInfiniteFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  ContextMenu,
  ContextMenuContent,
} from "@/components/ui-primitives/context-menu";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActions } from "@/stores/quick-actions-store";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  services: vi.fn(),
  renderTile: vi.fn(),
  error: vi.fn(),
  navigate: vi.fn(),
  updateFileTags: vi.fn(),
  setRating: vi.fn(),
}));

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => mocks.navigate,
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.error, warning: vi.fn(), success: vi.fn() },
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  getServices: mocks.services,
  updateFileTags: mocks.updateFileTags,
  setRating: mocks.setRating,
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));

const hasPermission = () => true;
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission, isFetched: true }),
}));
vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useApiVersionQuery: () => ({ data: { version: 999 } }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-pages", async () => {
  const { useMutation } = await import("@tanstack/react-query");
  return {
    useAddFilesToScratchpadMutation: () =>
      useMutation({
        mutationKey: ["addFilesToScratchpad"],
        mutationFn: () => Promise.resolve("scratchpad"),
      }),
  };
});

const getUrls = () => ({
  fileUrl: "file-url",
  thumbnailUrl: "thumbnail-url",
  downloadUrl: "download-url",
});
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useFileActionUrls: () => getUrls,
}));
vi.mock("@/stores/scratchpad-settings-store", () => ({
  useScratchpadHideSentFiles: () => false,
}));

const readOnly = new Set<string>();
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => readOnly,
}));
vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  usePrefetchServiceRatingSvgs: () => vi.fn(),
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-review-queue-navigation", () => ({
  useReviewQueueNavigation: () => reviewNavigation,
}));
const reviewNavigation = { startReview: vi.fn(), addToReview: vi.fn() };
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueRemaining: () => 0,
}));

const items: Array<ThumbnailItemActionData> = Array.from(
  { length: 25 },
  (_, index) => ({
    file_id: index + 1,
    is_inbox: true,
    is_trashed: false,
    is_deleted: false,
    mime: "image/png",
    ext: "png",
    filetype_human: "PNG",
    ratings: { likes: false },
  }),
);
const ids = items.map((item) => item.file_id);
const metadataKey = getInfiniteFileMetadataQueryKey(ids);
const readMetadata = (client: QueryClient, fileId: number) =>
  getCachedInfiniteFileMetadata(client, fileId, metadataKey);

let client: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.archive.mockResolvedValue(undefined);
  mocks.services.mockResolvedValue({ services: {} });
  mocks.setRating.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(metadataKey, {
    pages: [{ metadata: items }],
    pageParams: [0],
  });
  const { result, unmount } = renderHook(
    useThumbnailInteractionSettingsActions,
  );
  act(() => result.current.reset());
  unmount();
  const quickActions = renderHook(useQuickActions);
  act(() => quickActions.result.current.reset());
  quickActions.unmount();
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

const Tile = memo(function ExecutorTestTile({
  item,
}: {
  item: ThumbnailItemActionData;
}) {
  mocks.renderTile(item.file_id);
  const action = useThumbnailItemActions(item).getCommand("archive");
  return (
    <button
      type="button"
      aria-label={`Archive ${item.file_id}`}
      disabled={action.disabled}
      onClick={action.onClick}
    />
  );
});

function Surface({
  count,
  surface = "gallery",
  showRatings = false,
}: {
  count: number;
  surface?: "gallery" | "filmstrip";
  showRatings?: boolean;
}) {
  return (
    <QueryClientProvider client={client}>
      <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
        <ThumbnailActionsProvider surface={surface}>
          {items.slice(0, count).map((item) => (
            <Tile key={item.file_id} item={item} />
          ))}
          {showRatings && (
            <ContextMenu defaultOpen>
              <ContextMenuContent>
                <ThumbnailGalleryRatingsMenuContent item={items[0]} />
              </ContextMenuContent>
            </ContextMenu>
          )}
        </ThumbnailActionsProvider>
      </ThumbnailGalleryItemContextRoot>
    </QueryClientProvider>
  );
}

test("shares a fixed number of mutation subscriptions across thumbnails", () => {
  const cache = client.getMutationCache();
  const subscribe = cache.subscribe.bind(cache);
  let activeSubscriptions = 0;
  vi.spyOn(cache, "subscribe").mockImplementation((listener) => {
    activeSubscriptions++;
    const unsubscribe = subscribe(listener);
    return () => {
      activeSubscriptions--;
      unsubscribe();
    };
  });

  const view = render(<Surface count={1} />);
  const oneTileSubscriptions = activeSubscriptions;
  expect(oneTileSubscriptions).toBeGreaterThan(0);
  view.rerender(<Surface count={25} />);
  expect(activeSubscriptions).toBe(oneTileSubscriptions);
  view.unmount();
  expect(activeSubscriptions).toBe(0);
});

test("updates pending state for the target file without rerendering another tile", async () => {
  let release: (() => void) | undefined;
  mocks.archive.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  render(<Surface count={2} />);
  mocks.renderTile.mockClear();

  fireEvent.click(screen.getByRole("button", { name: "Archive 1" }));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Archive 1" })).toHaveProperty(
      "disabled",
      true,
    ),
  );
  expect(screen.getByRole("button", { name: "Archive 2" })).toHaveProperty(
    "disabled",
    false,
  );
  expect(mocks.renderTile.mock.calls.map(([id]) => id)).not.toContain(2);
  expect(mocks.archive).toHaveBeenCalledExactlyOnceWith({ file_id: 1 });

  await act(() => {
    if (!release) throw new Error("Missing archive resolver.");
    release();
  });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Archive 1" })).toHaveProperty(
      "disabled",
      false,
    ),
  );
  expect(mocks.renderTile.mock.calls.map(([id]) => id)).not.toContain(2);
});

test.each([
  ["setRating", { file_id: 1, rating_service_key: "likes" }],
  ["updateFileTags", { file_id: 1, changes: [{ serviceKey: "tags" }] }],
  ["addFilesToScratchpad", { file_id: 1 }],
  ["clearFileViews", { fileId: 1 }],
] as const)(
  "keeps unrelated tiles stable during a %s mutation",
  async (key, variables) => {
    let release: (() => void) | undefined;
    const request = new Promise<void>((resolve) => {
      release = resolve;
    });
    const mutation = client.getMutationCache().build(client, {
      mutationKey: [key],
      mutationFn: () => request,
    });
    render(<Surface count={2} />);
    mocks.renderTile.mockClear();

    let completion: Promise<void>;
    act(() => {
      completion = mutation.execute(variables);
    });
    await waitFor(() => expect(mocks.renderTile).toHaveBeenCalledWith(1));
    expect(mocks.renderTile.mock.calls.map(([id]) => id)).not.toContain(2);

    await act(async () => {
      if (!release) throw new Error("Missing mutation resolver.");
      release();
      await completion;
    });
    expect(mocks.renderTile.mock.calls.map(([id]) => id)).not.toContain(2);
  },
);

test("filmstrips ignore primary and secondary commands when loading services", async () => {
  const { result, unmount } = renderHook(
    useThumbnailInteractionSettingsActions,
  );
  act(() => {
    result.current.setPrimaryAction({ type: "rating" });
    result.current.setSecondaryAction({ type: "tag" });
  });
  unmount();

  const view = render(<Surface count={1} surface="filmstrip" />);
  await act(async () => {});
  expect(mocks.services).not.toHaveBeenCalled();

  view.rerender(<Surface count={1} surface="gallery" />);
  await waitFor(() => expect(mocks.services).toHaveBeenCalledOnce());
});

test("filmstrip button commands load their required services", async () => {
  const { result, unmount } = renderHook(useQuickActions);
  act(() => result.current.addButton({ type: "rating" }));
  unmount();

  render(<Surface count={1} surface="filmstrip" />);
  await waitFor(() => expect(mocks.services).toHaveBeenCalledOnce());
});

test("rating controls load services on demand and can edit through the shared executor", async () => {
  mocks.services.mockResolvedValue({
    services: {
      likes: {
        name: "Favourites",
        type: ServiceType.RATING_LIKE,
        type_pretty: "like/dislike",
        star_shape: "heart",
      },
    },
  });
  const view = render(<Surface count={1} />);
  await act(async () => {});
  expect(mocks.services).not.toHaveBeenCalled();

  view.rerender(<Surface count={1} showRatings />);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Favourites" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Like" }));
  await waitFor(() =>
    expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith({
      file_id: 1,
      rating_service_key: "likes",
      rating: true,
    }),
  );
  expect(mocks.services).toHaveBeenCalledOnce();
});

test.each([
  [
    { type: "set", serviceKey: "likes", value: true },
    null,
    "Add to Favourites",
  ],
  [
    { type: "set", serviceKey: "likes", value: true },
    true,
    "Remove from Favourites",
  ],
  [
    { type: "set", serviceKey: "likes", value: false },
    null,
    "Dislike in Favourites",
  ],
  [
    { type: "set", serviceKey: "likes", value: false },
    false,
    "Clear dislike in Favourites",
  ],
  [{ type: "set", serviceKey: "stars", value: 3 }, null, "Set Quality to 3/5"],
  [{ type: "set", serviceKey: "stars", value: 0 }, null, "Set Quality to 0/5"],
  [
    { type: "set", serviceKey: "stars", value: 3 },
    3,
    "Clear rating for Quality",
  ],
  [
    { type: "adjust", serviceKey: "counter", delta: 1 },
    3,
    "Increase Count by 1",
  ],
  [
    { type: "adjust", serviceKey: "counter", delta: -1 },
    3,
    "Decrease Count by 1",
  ],
] as const)(
  "describes rating operation %j at %s as %s",
  async (operation, currentValue, label) => {
    mocks.services.mockResolvedValue({
      services: {
        likes: {
          name: "Favourites",
          type: ServiceType.RATING_LIKE,
          type_pretty: "like/dislike",
          star_shape: "heart",
        },
        stars: {
          name: "Quality",
          type: ServiceType.RATING_NUMERICAL,
          type_pretty: "numerical",
          star_shape: "fat star",
          min_stars: 0,
          max_stars: 5,
        },
        counter: {
          name: "Count",
          type: ServiceType.RATING_INC_DEC,
          type_pretty: "inc/dec",
          star_shape: "incDecServiceIcon",
        },
      },
    });
    const preset = { type: "rating", operation } as const;
    const settings = renderHook(useQuickActions);
    act(() => settings.result.current.addButton(preset));
    settings.unmount();
    const item = {
      ...items[0],
      ratings: { [operation.serviceKey]: currentValue },
    };
    const { result } = renderHook(
      () => useThumbnailItemActions(item).getCommand(preset),
      {
        wrapper: ({ children }) => (
          <QueryClientProvider client={client}>
            <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
              <ThumbnailActionsProvider surface="gallery">
                {children}
              </ThumbnailActionsProvider>
            </ThumbnailGalleryItemContextRoot>
          </QueryClientProvider>
        ),
      },
    );
    await waitFor(() => expect(result.current.label).toBe(label));
  },
);

test("quick-rating commands toggle the live cached value and provide their service/status", async () => {
  mocks.services.mockResolvedValue({
    services: {
      likes: {
        name: "Favourites",
        type: ServiceType.RATING_LIKE,
        type_pretty: "like/dislike",
        star_shape: "heart",
      },
    },
  });
  const preset = {
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: false },
  } as const;
  const settings = renderHook(useQuickActions);
  act(() => settings.result.current.addButton(preset));
  settings.unmount();
  const { result } = renderHook(
    () => useThumbnailItemActions(items[0]).getCommand(preset),
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
            <ThumbnailActionsProvider surface="gallery">
              {children}
            </ThumbnailActionsProvider>
          </ThumbnailGalleryItemContextRoot>
        </QueryClientProvider>
      ),
    },
  );
  await waitFor(() => expect(result.current.disabled).toBe(false));
  expect(result.current.label).toBe("Clear dislike in Favourites");
  expect(result.current.rating).toMatchObject({
    operation: preset.operation,
    value: false,
    service: { name: "Favourites" },
  });
  const retained = result.current.onClick;
  for (const [index, value] of [null, false, null].entries()) {
    act(() => retained());
    await waitFor(() =>
      expect(mocks.setRating).toHaveBeenCalledTimes(index + 1),
    );
    await waitFor(() =>
      expect(client.isMutating({ mutationKey: ["setRating"] })).toBe(0),
    );
    expect(mocks.setRating).toHaveBeenNthCalledWith(index + 1, {
      file_id: 1,
      rating_service_key: "likes",
      rating: value,
    });
  }
});
