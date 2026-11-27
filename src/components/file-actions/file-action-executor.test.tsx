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
import { ThumbnailGalleryItemInteractions } from "@/components/thumbnail-gallery/thumbnail-gallery-item-interactions";
import { ThumbnailGalleryItemPrimaryAction } from "@/components/thumbnail-gallery/thumbnail-gallery-item-frame";
import { ThumbnailGalleryItemContextRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { ThumbnailActionsProvider } from "@/components/thumbnail-gallery/thumbnail-actions-provider";
import {
  CanvasType,
  Permission,
  ServiceType,
  TagStatus,
} from "@/integrations/hydrus-api/models";
import {
  useSearchQueriesActions,
  useSearchQueryEntry,
} from "@/stores/search-queries-store";
import { queryToHydrusSearch } from "@/routes/_auth/(search)/-lib/query-to-hydrus-search";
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
import {
  FileDetailActionsProvider,
  FileDetailQuickActions,
} from "@/components/file-detail/file-detail-quick-actions";
import { ReviewQuickActions } from "@/routes/_auth/(review)/-components/review-quick-actions";
import { useReviewSwipeDeck } from "@/routes/_auth/(review)/-components/review-swipe-deck";
import {
  useReviewQueueActions,
  useReviewQueueCurrentFileId,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
import { useSidebarSide } from "@/stores/sidebar-store";
import { FileRatingsMenuContent } from "./file-ratings-menu-content";
import {
  FileActionsProvider,
  useFileItemActions,
} from "./file-action-executor";
import type { FileCommandAction } from "@/lib/file-commands";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileItemActionData } from "./file-action-executor";
import type * as ReviewQueueStore from "@/stores/review-queue-store";
import type * as Router from "@tanstack/react-router";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  unarchive: vi.fn(),
  services: vi.fn(),
  renderTile: vi.fn(),
  error: vi.fn(),
  success: vi.fn<
    (
      message: ReactNode,
      options?: {
        description?: ReactNode;
        action?: { label: string; onClick: () => void };
      },
    ) => void
  >(),
  navigate: vi.fn(),
  updateFileTags: vi.fn(),
  setRating: vi.fn(),
  setFileViewtime: vi.fn(),
  getMetadata: vi.fn(),
  warning: vi.fn(),
  canSearch: true,
  isMobile: false,
}));

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => mocks.isMobile }));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => mocks.navigate,
}));
vi.mock("sonner", () => ({
  toast: { error: mocks.error, warning: mocks.warning, success: mocks.success },
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  unarchiveFiles: mocks.unarchive,
  getServices: mocks.services,
  updateFileTags: mocks.updateFileTags,
  setRating: mocks.setRating,
  setFileViewtime: mocks.setFileViewtime,
  getFileMetadata: mocks.getMetadata,
}));
vi.mock("@/integrations/hydrus-api/hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
}));
const mockNamespaceColors = { creator: "rgb(100, 150, 200)" };
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
  useNamespaceColors: () => mockNamespaceColors,
}));

const hasPermission = (permission: Permission) =>
  permission !== Permission.SEARCH_FOR_AND_FETCH_FILES || mocks.canSearch;
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission, isFetched: true }),
}));
vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useApiVersionQuery: () => ({ data: { version: 999 } }),
  useHasPermission: (permission: Permission) => hasPermission(permission),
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
  usePrefetchFileImage: () => {},
}));
vi.mock(
  "@/routes/_auth/(review)/-components/use-review-keyboard-shortcuts",
  () => ({
    useReviewKeyboardShortcuts: vi.fn(),
  }),
);
vi.mock("@/routes/_auth/(review)/-components/review-card-content", () => ({
  ReviewCardContent: () => null,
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
vi.mock("@/stores/review-queue-store", async (importOriginal) => ({
  ...(await importOriginal<typeof ReviewQueueStore>()),
  useReviewQueueRemaining: () => 0,
}));
vi.mock("@/components/tag/file-tags-sheet", () => ({
  FileTagsSheet: ({
    fileId,
    onClose,
  }: {
    fileId: number;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label="File tags">
      File {fileId}
      <button onClick={onClose}>Close tags</button>
    </div>
  ),
}));

const items: Array<FileItemActionData> = Array.from(
  { length: 25 },
  (_, index) => ({
    file_id: index + 1,
    hash: (index + 1).toString(16).padStart(64, "0"),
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
  mocks.canSearch = true;
  mocks.isMobile = false;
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

test.each([
  {
    scenario: "the selected file and following files",
    reviewFileIds: [3, 2, 1, 4],
    expected: [2, 1, 4],
  },
  {
    scenario: "only the selected file when it is missing from the source",
    reviewFileIds: [3, 1, 4],
    expected: [2],
  },
  {
    scenario: "only the selected file when there is no source list",
    reviewFileIds: undefined,
    expected: [2],
  },
])("starts a review with $scenario", ({ reviewFileIds, expected }) => {
  const { result } = renderHook(() => useFileItemActions(items[1]), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>
        <FileActionsProvider
          readMetadata={readMetadata}
          actionTypes={[]}
          reviewFileIds={reviewFileIds}
        >
          {children}
        </FileActionsProvider>
      </QueryClientProvider>
    ),
  });

  act(() => result.current.getCommand("newReview").onClick());

  expect(reviewNavigation.startReview).toHaveBeenCalledExactlyOnceWith(
    expected,
    undefined,
  );
});

const discoveryTags = {
  all: {
    display_tags: {
      [TagStatus.CURRENT]: [
        "creator:alice",
        "series:example",
        "creator:bob",
        "creator:alice",
      ],
      [TagStatus.PENDING]: ["creator:pending"],
    },
    storage_tags: { [TagStatus.CURRENT]: ["creator:storage-only"] },
  },
};

function TagCommand({
  action,
  item,
}: {
  action: FileCommandAction;
  item: FileItemActionData;
}) {
  const command = useFileItemActions(item).getCommand(action);
  return (
    <button disabled={command.disabled} onClick={command.onClick}>
      {command.labelContent ?? command.label}
    </button>
  );
}

function renderTagCommand(
  action: FileCommandAction,
  tags = true,
  hash?: string,
) {
  return render(
    <QueryClientProvider client={client}>
      <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
        <ThumbnailActionsProvider surface="gallery">
          <TagCommand
            action={action}
            item={{
              ...items[0],
              ...(tags ? { tags: discoveryTags } : {}),
              ...(hash ? { hash } : {}),
            }}
          />
        </ThumbnailActionsProvider>
      </ThumbnailGalleryItemContextRoot>
    </QueryClientProvider>,
  );
}

test.each([
  [undefined, 4],
  [0, 0],
  [8, 8],
] as const)(
  "creates a similarity search with distance %s",
  async (distance, expectedDistance) => {
    const hash = "a".repeat(64);
    renderTagCommand({ type: "similarSearch", distance }, true, hash);
    fireEvent.click(screen.getByRole("button", { name: "Find similar files" }));
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledOnce());
    const [
      {
        params: { searchId },
      },
    ] = mocks.navigate.mock.calls[0];
    const entry = renderHook(() => useSearchQueryEntry(searchId)).result
      .current;
    expect(entry.staged.query.rules[0]).toMatchObject({
      field: "similar_to",
      similarHash: hash,
      value: String(expectedDistance),
    });
    expect(entry.displayName).toMatch(/^Similar files(?: \(\d+\))?$/);
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      `system:similar to ${hash} with distance ${expectedDistance}`,
      "system:limit = 256",
    ]);
    expect(mocks.getMetadata).not.toHaveBeenCalled();
  },
);

test("reuses a renamed similarity search without changing its name", async () => {
  renderTagCommand({ type: "similarSearch" }, true, "e".repeat(64));
  const button = screen.getByRole("button", { name: "Find similar files" });
  fireEvent.click(button);
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledOnce());
  const searchId: string = mocks.navigate.mock.calls[0][0].params.searchId;
  const { result } = renderHook(() => useSearchQueriesActions());
  act(() => result.current.setSearchDisplayName(searchId, "My similar files"));
  fireEvent.click(button);
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledTimes(2));
  expect(mocks.navigate.mock.calls[1][0].params.searchId).toBe(searchId);
  expect(
    renderHook(() => useSearchQueryEntry(searchId)).result.current.displayName,
  ).toBe("My similar files");
});

test("rejects invalid similarity configuration", () => {
  renderTagCommand(
    { type: "similarSearch", distance: -1 },
    true,
    "c".repeat(64),
  );
  const invalidDistance = screen.getByRole("button", {
    name: "Find similar files",
  });
  expect((invalidDistance as HTMLButtonElement).disabled).toBe(true);
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("disables similarity search without search permission", () => {
  mocks.canSearch = false;
  renderTagCommand({ type: "similarSearch" }, true, "d".repeat(64));
  expect(
    screen.getByRole<HTMLButtonElement>("button", {
      name: "Find similar files",
    }).disabled,
  ).toBe(true);
});

test.each(["and", "or"] as const)(
  "searches the clicked file's current displayed namespace tags with %s",
  async (combinator) => {
    mocks.services.mockResolvedValue({
      services: {
        all: { name: "All known tags", type: ServiceType.ALL_KNOWN_TAGS },
      },
    });
    renderTagCommand({ type: "tagSearch", namespace: " Creator ", combinator });
    expect(mocks.services).not.toHaveBeenCalled();
    expect(mocks.getMetadata).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", {
        name: `Search ${combinator === "and" ? "all" : "any"} matching creator`,
      }),
    );
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledOnce());
    const [
      {
        params: { searchId },
      },
    ] = mocks.navigate.mock.calls[0];
    const entry = renderHook(() => useSearchQueryEntry(searchId)).result
      .current;
    expect(queryToHydrusSearch(entry.staged.query)).toEqual([
      ...(combinator === "or"
        ? [["creator:alice", "creator:bob"]]
        : ["creator:alice", "creator:bob"]),
      "system:limit = 256",
    ]);
    expect(mocks.getMetadata).not.toHaveBeenCalled();
    expect(mocks.updateFileTags).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", {
        name: `Search ${combinator === "and" ? "all" : "any"} matching creator`,
      }),
    );
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledTimes(2));
    expect(mocks.navigate).toHaveBeenLastCalledWith({
      to: "/search/$searchId",
      params: { searchId },
    });
  },
);

test("creates a namespace search in the background with a toast link when openSearch is false", async () => {
  mocks.services.mockResolvedValue({
    services: { all: { type: ServiceType.ALL_KNOWN_TAGS } },
  });
  renderTagCommand({
    type: "tagSearch",
    namespace: "creator",
    combinator: "or",
    openSearch: false,
  });
  const button = screen.getByRole("button", {
    name: "Search any matching creator",
  });
  expect(button.querySelector("span span")?.getAttribute("style")).toContain(
    "color: rgb(100, 150, 200)",
  );
  fireEvent.click(button);

  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(mocks.navigate).not.toHaveBeenCalled();

  const [message, options] = mocks.success.mock.calls[0];
  const toastView = render(<>{message}</>);
  expect(toastView.container.textContent).toBe("Created creator search");
  expect(
    toastView.container.querySelector("span span")?.getAttribute("style"),
  ).toContain("color: rgb(100, 150, 200)");
  expect(options?.description).toBe("creator:alice OR creator:bob");
  expect(options?.action?.label).toBe("Open search");

  options?.action?.onClick();
  expect(mocks.navigate).toHaveBeenCalledOnce();
  const [
    {
      to,
      params: { searchId },
    },
  ] = mocks.navigate.mock.calls[0];
  expect(to).toBe("/search/$searchId");
  const entry = renderHook(() => useSearchQueryEntry(searchId)).result.current;
  expect(queryToHydrusSearch(entry.staged.query)).toEqual([
    ["creator:alice", "creator:bob"],
    "system:limit = 256",
  ]);
});

test("loads missing metadata on demand and deduplicates repeated clicks", async () => {
  mocks.services.mockResolvedValue({
    services: { all: { type: ServiceType.ALL_KNOWN_TAGS } },
  });
  let release: (() => void) | undefined;
  mocks.getMetadata.mockImplementation(
    () =>
      new Promise((resolve) => {
        release = () =>
          resolve({ metadata: [{ ...items[0], tags: discoveryTags }] });
      }),
  );
  renderTagCommand({ type: "tagSearch", namespace: "creator" }, false);
  expect(mocks.getMetadata).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button"));
  fireEvent.click(screen.getByRole("button"));
  expect(mocks.warning).toHaveBeenCalledWith(
    "A tag search is already being prepared for this file.",
  );
  await waitFor(() => expect(release).toBeDefined());
  act(() => {
    release?.();
  });
  await waitFor(() => expect(mocks.navigate).toHaveBeenCalledOnce());
  expect(mocks.getMetadata).toHaveBeenCalledExactlyOnceWith([1]);
});

test("does not create an unrestricted search when no tags match", async () => {
  mocks.services.mockResolvedValue({
    services: { all: { type: ServiceType.ALL_KNOWN_TAGS } },
  });
  renderTagCommand({ type: "tagSearch", namespace: "character" });
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() =>
    expect(mocks.warning).toHaveBeenCalledWith(
      "No character tags for this file.",
    ),
  );
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("reports metadata failures without opening a search page", async () => {
  mocks.services.mockResolvedValue({ services: {} });
  mocks.getMetadata.mockRejectedValue(new Error("Metadata unavailable"));
  renderTagCommand({ type: "tagSearch", namespace: "creator" }, false);
  fireEvent.click(screen.getByRole("button"));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith("Could not open a tag search.", {
      description: "Metadata unavailable",
    }),
  );
  expect(mocks.navigate).not.toHaveBeenCalled();
});

test("opens one full tag panel and closes it without changing tags", () => {
  renderTagCommand({ type: "showTags" });
  fireEvent.click(screen.getByRole("button"));
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(screen.getByText("File 1")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Close tags" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(mocks.updateFileTags).not.toHaveBeenCalled();
  expect(mocks.getMetadata).not.toHaveBeenCalled();
});

test("highlights only the file whose tag sheet is open and clears it on close", () => {
  const settings = renderHook(useThumbnailInteractionSettingsActions);
  act(() => {
    settings.result.current.setPrimaryAction({ type: "showTags" });
    settings.result.current.setSecondaryAction({ type: "none" });
  });
  settings.unmount();
  const activeChanges = [vi.fn(), vi.fn()];
  render(
    <QueryClientProvider client={client}>
      <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
        <ThumbnailActionsProvider surface="gallery">
          {items.slice(0, 2).map((item, index) => (
            <ThumbnailGalleryItemInteractions
              key={item.file_id}
              item={item}
              fileLink={{
                to: "/file/$fileId",
                params: { fileId: String(item.file_id) },
              }}
              width={200}
              itemIndex={index}
              tabIndex={0}
              aria-label={`File ${item.file_id}`}
              onActiveChange={activeChanges[index]}
            >
              <span data-testid={`visual-${item.file_id}`} />
            </ThumbnailGalleryItemInteractions>
          ))}
        </ThumbnailActionsProvider>
      </ThumbnailGalleryItemContextRoot>
    </QueryClientProvider>,
  );
  const first = screen.getByTestId("visual-1");
  const second = screen.getByTestId("visual-2");
  expect(first.closest("[data-menu-open]")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "File 1" }));
  expect(first.closest("[data-menu-open]")).not.toBeNull();
  expect(first.parentElement?.classList.contains("ring-offset-primary")).toBe(
    true,
  );
  expect(second.closest("[data-menu-open]")).toBeNull();
  expect(activeChanges[0]).toHaveBeenLastCalledWith(true);

  fireEvent.click(screen.getByRole("button", { name: "File 2" }));
  expect(first.closest("[data-menu-open]")).toBeNull();
  expect(second.closest("[data-menu-open]")).not.toBeNull();
  expect(activeChanges[0]).toHaveBeenLastCalledWith(false);
  expect(activeChanges[1]).toHaveBeenLastCalledWith(true);

  fireEvent.click(screen.getByRole("button", { name: "Close tags" }));
  expect(second.closest("[data-menu-open]")).toBeNull();
  expect(second.parentElement?.classList.contains("ring-offset-primary")).toBe(
    false,
  );
  expect(activeChanges[1]).toHaveBeenLastCalledWith(false);
});

test.each(["showTags", "tagSearch"] as const)(
  "disables %s without permission to fetch files",
  (type) => {
    mocks.canSearch = false;
    renderTagCommand(
      type === "tagSearch" ? { type, namespace: "creator" } : { type },
    );
    expect(screen.getByRole("button")).toHaveProperty("disabled", true);
    expect(mocks.services).not.toHaveBeenCalled();
  },
);

const Tile = memo(function ExecutorTestTile({
  item,
}: {
  item: FileItemActionData;
}) {
  mocks.renderTile(item.file_id);
  const action = useFileItemActions(item).getCommand("archive");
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
                <FileRatingsMenuContent item={items[0]} />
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
  {
    name: "archive",
    action: { type: "archive" } as const,
    mutation: mocks.archive,
    label: "Archive",
  },
  {
    name: "rating",
    action: {
      type: "rating",
      operation: { type: "set", serviceKey: "likes", value: true },
    } as const,
    mutation: mocks.setRating,
    label: "Add to Favourites",
  },
  {
    name: "add-tag",
    action: {
      type: "tag",
      operation: { type: "add", serviceKey: "tags", tag: "example:new" },
    } as const,
    mutation: mocks.updateFileTags,
    label: 'Add "example:new" to My tags',
  },
  {
    name: "remove-tag",
    action: {
      type: "tag",
      operation: {
        type: "remove",
        serviceKey: "tags",
        tag: "example:existing",
      },
    } as const,
    mutation: mocks.updateFileTags,
    label: 'Remove "example:existing" from My tags',
  },
])(
  "keeps the $name button stable and guarded while pending",
  async ({ action, mutation, label }) => {
    mocks.services.mockResolvedValue({
      services: {
        likes: {
          name: "Favourites",
          type: ServiceType.RATING_LIKE,
          type_pretty: "like/dislike",
          star_shape: "heart",
        },
        tags: {
          name: "My tags",
          type: ServiceType.LOCAL_TAG_DOMAIN,
          type_pretty: "local tags",
        },
      },
    });
    const item = {
      ...items[0],
      tags: {
        tags: {
          storage_tags: { [TagStatus.CURRENT]: ["example:existing"] },
          display_tags: { [TagStatus.CURRENT]: ["example:existing"] },
        },
      },
    };
    client.setQueryData(metadataKey, {
      pages: [{ metadata: [item] }],
      pageParams: [0],
    });
    let release: (() => void) | undefined;
    mutation.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    const settings = renderHook(useQuickActions);
    act(() => {
      settings.result.current.addButton(action);
    });
    settings.unmount();

    function ActionTile() {
      const commands = useFileItemActions(item);
      return (
        <ThumbnailGalleryItemPrimaryAction
          fileLink={{ to: "/file/$fileId", params: { fileId: "1" } }}
          width={200}
          itemIndex={0}
          tabIndex={0}
          aria-label="File 1"
          primaryAction={{ type: "none" }}
          secondaryAction={{ type: "none" }}
          buttons={[{ id: "action", action }]}
          commands={commands}
        />
      );
    }

    render(
      <QueryClientProvider client={client}>
        <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
          <ThumbnailActionsProvider surface="gallery">
            <ActionTile />
          </ThumbnailActionsProvider>
        </ThumbnailGalleryItemContextRoot>
      </QueryClientProvider>,
    );
    const button = await screen.findByRole("button", {
      name: `${label} for File 1`,
    });
    const icon = button.querySelector("svg");
    act(() => button.focus());
    fireEvent.click(button);

    await waitFor(() => expect(button.getAttribute("aria-busy")).toBe("true"));
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(button).toHaveProperty("disabled", false);
    expect(document.activeElement).toBe(button);
    expect(button.querySelector("svg")).toBe(icon);
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.keyUp(button, { key: "Enter" });
    expect(mutation).toHaveBeenCalledTimes(1);

    await act(() => {
      if (!release) throw new Error("Missing action resolver.");
      release();
    });
    await waitFor(() => expect(button.hasAttribute("aria-busy")).toBe(false));
    expect(button.getAttribute("aria-disabled")).not.toBe("true");
    expect(document.activeElement).toBe(button);
  },
);

test.each(["clearViews", "clearViewtime"] as const)(
  "exposes pending state and blocks repeat %s commands",
  async (type) => {
    const item = {
      ...items[0],
      file_viewing_statistics: [
        {
          canvas_type: CanvasType.CLIENT_API,
          canvas_type_pretty: "Client API",
          views: 7,
          viewtime: 19,
          last_viewed_timestamp: null,
        },
      ],
    };
    client.setQueryData(metadataKey, {
      pages: [{ metadata: [item] }],
      pageParams: [0],
    });
    let release: (() => void) | undefined;
    mocks.setFileViewtime.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        release = resolve;
      }),
    );
    const { result } = renderHook(() => useFileItemActions(item), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>
          <ThumbnailGalleryItemContextRoot readMetadata={readMetadata}>
            <ThumbnailActionsProvider surface="gallery">
              {children}
            </ThumbnailActionsProvider>
          </ThumbnailGalleryItemContextRoot>
        </QueryClientProvider>
      ),
    });
    expect(result.current.getCommand(type).disabled).toBe(false);
    act(() => result.current.getCommand(type).onClick());
    await waitFor(() =>
      expect(result.current.getCommand(type).isPending).toBe(true),
    );
    for (const commandType of ["clearViews", "clearViewtime"] as const) {
      const command = result.current.getCommand(commandType);
      expect(command.isPending).toBe(true);
      expect(command.disabled).toBe(true);
      act(() => command.onClick());
    }
    expect(mocks.setFileViewtime).toHaveBeenCalledTimes(1);
    await act(() => {
      if (!release) throw new Error("Missing statistics resolver.");
      release();
    });
    await waitFor(() =>
      expect(result.current.getCommand(type).isPending).toBe(false),
    );
    expect(result.current.getCommand(type).disabled).toBe(false);
  },
);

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

const singleFileMetadata = {
  file_id: 42,
  is_inbox: true,
  is_trashed: false,
  is_deleted: false,
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  has_audio: null,
  hash: "fixture",
  height: 200,
  width: 200,
  mime: "image/png",
  num_frames: null,
  num_words: null,
  size: 1,
} satisfies FileMetadata;

test("file-detail overlay quick actions keep the sidebar open after the menu closes", async () => {
  const data = singleFileMetadata;
  const sidebar = renderHook(() => useSidebarSide("right"));
  act(() => sidebar.result.current.setMobileOpen(false));
  client.setQueryData(["getSingleFileMetadata", data.file_id], data);
  const quickActions = renderHook(useQuickActions).result.current;
  act(() => {
    quickActions.addButton({ type: "showTags" });
    quickActions.addButton({ type: "archive" });
  });
  render(
    <QueryClientProvider client={client}>
      <FileDetailActionsProvider>
        <FileDetailQuickActions data={data} tagsPresentation="mobile-sidebar" />
      </FileDetailActionsProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Show file tags" }),
  );
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  expect(sidebar.result.current.mobileOpen).toBe(true);
  expect(screen.queryByRole("dialog", { name: "File tags" })).toBeNull();
  act(() => sidebar.result.current.setMobileOpen(false));
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
  await waitFor(() =>
    expect(mocks.archive).toHaveBeenCalledExactlyOnceWith({ file_id: 42 }),
  );
});

test.each([
  { surface: "file details", mobile: false },
  { surface: "file details", mobile: true },
  { surface: "Review", mobile: false },
  { surface: "Review", mobile: true },
])(
  "opens the existing tags sidebar in $surface (mobile=$mobile) without toggling it closed",
  async ({ surface, mobile }) => {
    mocks.isMobile = mobile;
    const state = renderHook(() => ({
      sidebar: useSidebarSide("right"),
      settings: useReviewSettingsActions(),
      quickActions: useQuickActions(),
    }));
    act(() => {
      state.result.current.sidebar.setDesktopOpen(false);
      state.result.current.sidebar.setMobileOpen(false);
      state.result.current.settings.setImmersiveMode(false);
      state.result.current.quickActions.addButton({ type: "showTags" });
    });
    client.setQueryData(["getSingleFileMetadata", 42], singleFileMetadata);
    render(
      <QueryClientProvider client={client}>
        {surface === "Review" ? (
          <ReviewQuickActions data={singleFileMetadata} />
        ) : (
          <FileDetailActionsProvider>
            <FileDetailQuickActions data={singleFileMetadata} />
          </FileDetailActionsProvider>
        )}
      </QueryClientProvider>,
    );
    for (let attempt = 0; attempt < 2; attempt++) {
      fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
      fireEvent.click(
        await screen.findByRole("menuitem", { name: "Show file tags" }),
      );
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      expect(state.result.current.sidebar.desktopOpen).toBe(true);
      expect(state.result.current.sidebar.mobileOpen).toBe(mobile);
      expect(screen.queryByRole("dialog", { name: "File tags" })).toBeNull();
    }
  },
);

test.each([false, true])(
  "Review theater quick actions use the sidebar drawer (mobile=%s)",
  async (mobile) => {
    mocks.isMobile = mobile;
    const state = renderHook(() => ({
      sidebar: useSidebarSide("right"),
      settings: useReviewSettingsActions(),
      quickActions: useQuickActions(),
    }));
    act(() => {
      state.result.current.sidebar.setDesktopOpen(false);
      state.result.current.sidebar.setMobileOpen(false);
      state.result.current.settings.setImmersiveMode(true);
      state.result.current.quickActions.addButton({ type: "showTags" });
    });
    client.setQueryData(["getSingleFileMetadata", 42], singleFileMetadata);
    try {
      render(
        <QueryClientProvider client={client}>
          <ReviewQuickActions data={singleFileMetadata} />
        </QueryClientProvider>,
      );
      fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
      fireEvent.click(
        await screen.findByRole("menuitem", { name: "Show file tags" }),
      );
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      expect(state.result.current.sidebar.desktopOpen).toBe(true);
      expect(state.result.current.sidebar.mobileOpen).toBe(true);
      expect(screen.queryByRole("dialog", { name: "File tags" })).toBeNull();
    } finally {
      act(() => {
        state.result.current.settings.setImmersiveMode(false);
        state.result.current.sidebar.setMobileOpen(false);
      });
    }
  },
);

test("Review quick archive is independent of decisions and survives archive-swipe undo", async () => {
  let archived = false;
  mocks.archive.mockImplementation(() => {
    archived = true;
    return Promise.resolve();
  });
  mocks.getMetadata.mockImplementation((fileIds: Array<number>) =>
    Promise.resolve({
      metadata: fileIds.map((fileId) => ({
        ...singleFileMetadata,
        file_id: fileId,
        is_inbox: fileId === 42 ? !archived : true,
      })),
    }),
  );
  const state = renderHook(() => ({
    actions: useReviewQueueActions(),
    settings: useReviewSettingsActions(),
    currentFileId: useReviewQueueCurrentFileId(),
    history: useReviewQueueHistory(),
    quickActions: useQuickActions(),
  }));
  act(() => {
    state.result.current.settings.resetBindings();
    state.result.current.settings.setBinding("left", { fileAction: "archive" });
    state.result.current.actions.setQueue([42, 43]);
    state.result.current.quickActions.addButton({ type: "archive" });
  });
  client.setQueryData(["getSingleFileMetadata", 42], singleFileMetadata);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const deck = renderHook(useReviewSwipeDeck, { wrapper });
  try {
    render(<ReviewQuickActions data={singleFileMetadata} />, { wrapper });
    fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Archive" }));
    await waitFor(() => {
      expect(mocks.archive).toHaveBeenCalledExactlyOnceWith({ file_id: 42 });
      expect(
        client.getQueryData<FileMetadata>(["getSingleFileMetadata", 42])
          ?.is_inbox,
      ).toBe(false);
    });
    expect(state.result.current.currentFileId).toBe(42);
    expect(state.result.current.history).toEqual([]);

    act(() => deck.result.current.handleInstantSwipe("left"));
    expect(state.result.current.currentFileId).toBe(43);
    expect(state.result.current.history).toHaveLength(1);
    expect(state.result.current.history[0].restore).toMatchObject({
      fileState: "archived",
      fileActionDispatched: false,
    });
    expect(mocks.archive).toHaveBeenCalledOnce();

    act(() => deck.result.current.performUndo());
    expect(state.result.current.currentFileId).toBe(42);
    expect(state.result.current.history).toEqual([]);
    expect(mocks.unarchive).not.toHaveBeenCalled();
    expect(
      client.getQueryData<FileMetadata>(["getSingleFileMetadata", 42])
        ?.is_inbox,
    ).toBe(false);
  } finally {
    deck.unmount();
    act(() => {
      state.result.current.actions.clearQueue();
      state.result.current.settings.resetBindings();
    });
  }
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
      () => useFileItemActions(item).getCommand(preset),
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
    () => useFileItemActions(items[0]).getCommand(preset),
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
