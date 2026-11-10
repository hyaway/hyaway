// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IconArchive } from "@tabler/icons-react";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import type { FileActionsGroup } from "@/hooks/use-file-actions";
import type { FileManagementTarget } from "@/lib/file-management-operations";
import type { FileManagementMetadataReader } from "@/hooks/use-file-management-operations";
import {
  getCachedInfiniteFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { CanvasType } from "@/integrations/hydrus-api/models";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => {
  const context: {
    reviewFileIds: Array<number>;
    infoMode: "none" | "views" | "viewtime";
    reviewSource: { type: "searchPage"; entryKey: string };
  } = {
    reviewFileIds: [42, 43],
    infoMode: "none",
    reviewSource: { type: "searchPage", entryKey: "source" },
  };
  return {
    context,
    fileActions: vi.fn(),
    clearViewsHook: vi.fn(),
    clearViewtimeHook: vi.fn(),
    clearViews:
      vi.fn<
        (options: { fileId: number; currentViewtime: number }) => Promise<void>
      >(),
    clearViewtime:
      vi.fn<
        (options: { fileId: number; currentViews: number }) => Promise<void>
      >(),
    archive: vi.fn<() => Promise<void>>(),
    navigate: vi.fn(),
    setQueue: vi.fn(),
    addToQueue: vi.fn(),
    error: vi.fn(),
  };
});
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({
    ...mocks.context,
    readMetadata: (queryClient: QueryClient, fileId: number) =>
      getCachedInfiniteFileMetadata(
        queryClient,
        fileId,
        getInfiniteFileMetadataQueryKey([42, 43]),
      ),
  }),
}));
vi.mock("./use-thumbnail-gallery-view", () => ({
  getFileIdsFromFileId: (ids: Array<number>, fileId: number) => {
    const index = ids.indexOf(fileId);
    if (index < 0) throw new Error("Missing review file");
    return ids.slice(index);
  },
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true, isFetched: true }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueActions: () => ({
    setQueue: mocks.setQueue,
    addToQueue: mocks.addToQueue,
  }),
  useReviewQueueRemaining: () => 0,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock(
  "@/integrations/hydrus-api/queries/manage-files",
  async (importOriginal) => {
    const actual = await importOriginal<typeof ManagementQueries>();
    const { useMutation } = await import("@tanstack/react-query");
    return {
      ...actual,
      useClearFileViewsMutation: () => {
        mocks.clearViewsHook();
        return useMutation({
          mutationKey: actual.FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViews,
          mutationFn: (options: { fileId: number; currentViewtime: number }) =>
            mocks.clearViews(options),
        });
      },
      useClearFileViewtimeMutation: () => {
        mocks.clearViewtimeHook();
        return useMutation({
          mutationKey:
            actual.FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViewtime,
          mutationFn: (options: { fileId: number; currentViews: number }) =>
            mocks.clearViewtime(options),
        });
      },
    };
  },
);
vi.mock("@/hooks/use-file-actions", async () => {
  const { useFileManagementOperations } =
    await import("@/hooks/use-file-management-operations");
  return {
    useFileActions: function useFileActions(
      item: FileManagementTarget,
      { readMetadata }: { readMetadata: FileManagementMetadataReader },
    ): Array<FileActionsGroup> {
      mocks.fileActions();
      const operations = useFileManagementOperations(readMetadata);
      const availability = operations.getAvailability("archive", item.file_id);
      return [
        {
          id: "management",
          actions: [
            {
              id: "archive",
              label: "Archive",
              icon: IconArchive,
              disabled: availability.status === "unavailable",
              title:
                availability.status === "unavailable"
                  ? availability.message
                  : undefined,
              onClick: () => {
                operations.execute("archive", item.file_id);
              },
            },
          ],
        },
      ];
    },
  };
});

let client: QueryClient;
let activeMutationSubscriptions: number;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.archive.mockReset().mockResolvedValue(undefined);
  mocks.clearViews.mockReset().mockResolvedValue(undefined);
  mocks.clearViewtime.mockReset().mockResolvedValue(undefined);
  mocks.context.infoMode = "none";
  activeMutationSubscriptions = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(getInfiniteFileMetadataQueryKey([42, 43]), {
    pages: [{ metadata: [{ file_id: 42, is_inbox: true }] }],
    pageParams: [0],
  });
  const cache = client.getMutationCache();
  const subscribe = cache.subscribe.bind(cache);
  vi.spyOn(cache, "subscribe").mockImplementation((listener) => {
    activeMutationSubscriptions++;
    const unsubscribe = subscribe(listener);
    return () => {
      activeMutationSubscriptions--;
      unsubscribe();
    };
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function Menus({
  count = 1,
  hideReviewActions = false,
}: {
  count?: number;
  hideReviewActions?: boolean;
}) {
  return (
    <QueryClientProvider client={client}>
      {Array.from({ length: count }, (_, index) => (
        <ContextMenu key={index}>
          <ContextMenuTrigger render={<button>File {index}</button>} />
          <ThumbnailGalleryItemContextMenu
            hideReviewActions={hideReviewActions}
            item={{
              file_id: 42 + index,
              is_inbox: true,
              is_trashed: false,
              is_deleted: false,
              mime: "image/png",
              ext: "png",
              filetype_human: "PNG",
              file_viewing_statistics: [
                {
                  canvas_type: CanvasType.CLIENT_API,
                  canvas_type_pretty: "Client API",
                  views: 5,
                  viewtime: 1.25,
                  last_viewed_timestamp: null,
                },
              ],
            }}
          />
        </ContextMenu>
      ))}
    </QueryClientProvider>
  );
}

async function openFirstMenu() {
  fireEvent.contextMenu(screen.getByRole("button", { name: "File 0" }), {
    clientX: 20,
    clientY: 20,
  });
  return screen.findByRole("menuitem", { name: "Archive" });
}

test("closed thumbnails mount no action hooks or mutation-cache subscriptions", async () => {
  render(<Menus count={25} />);
  expect(mocks.fileActions).not.toHaveBeenCalled();
  expect(mocks.clearViewsHook).not.toHaveBeenCalled();
  expect(mocks.clearViewtimeHook).not.toHaveBeenCalled();
  expect(activeMutationSubscriptions).toBe(0);
  await openFirstMenu();
  expect(mocks.fileActions).toHaveBeenCalled();
  expect(mocks.clearViewsHook).toHaveBeenCalled();
  await waitFor(() => expect(activeMutationSubscriptions).toBe(2));
  fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
  await waitFor(() => expect(activeMutationSubscriptions).toBe(0));
});

test("closing and reopening a menu observes the outstanding request rather than creating a new lock", async () => {
  let release: (() => void) | undefined;
  mocks.archive.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  render(<Menus />);
  fireEvent.click(await openFirstMenu());
  await waitFor(() => expect(mocks.archive).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await waitFor(() => expect(activeMutationSubscriptions).toBe(0));
  const pending = await openFirstMenu();
  expect(pending.getAttribute("aria-disabled")).toBe("true");
  expect(pending.getAttribute("title")).toBe(
    "A file-management operation is already in progress for this file.",
  );
  fireEvent.click(pending);
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  await act(() => {
    if (!release) throw new Error("Missing request resolver");
    release();
  });
  await waitFor(() => {
    expect(
      screen
        .getByRole("menuitem", { name: "Archive" })
        .getAttribute("aria-disabled"),
    ).not.toBe("true");
  });
});

test("review-from-here ordering and navigation remain unchanged", async () => {
  render(<Menus />);
  await openFirstMenu();
  fireEvent.click(
    screen.getByRole("menuitem", { name: "New review from here" }),
  );
  expect(mocks.setQueue).toHaveBeenCalledWith(
    [42, 43],
    mocks.context.reviewSource,
  );
  expect(mocks.navigate).toHaveBeenCalledWith({ to: "/review" });
});

test("view statistics and source-scoped hiding remain available in lazy content", async () => {
  mocks.context.infoMode = "views";
  client.setQueryData(["searchFiles", "searchPage", "source"], {
    file_ids: [42, 43],
  });
  render(<Menus hideReviewActions />);
  await openFirstMenu();
  expect(
    screen.queryByRole("menuitem", { name: "New review from here" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Clear API views" }));
  await waitFor(() =>
    expect(mocks.clearViews).toHaveBeenCalledWith({
      fileId: 42,
      currentViewtime: 1.25,
    }),
  );
  await openFirstMenu();
  fireEvent.click(screen.getByRole("menuitem", { name: "Hide from view" }));
  expect(
    client.getQueryData(["searchFiles", "searchPage", "source"]),
  ).toMatchObject({
    file_ids: [42, 43],
    hyaway: { hiddenFileIds: [42] },
  });
});

test.each(["views", "viewtime"] as const)(
  "pending %s clearing remains disabled when its menu is reopened",
  async (mode) => {
    mocks.context.infoMode = mode;
    let release: (() => void) | undefined;
    const request = new Promise<void>((resolve) => {
      release = resolve;
    });
    const mutate = mode === "views" ? mocks.clearViews : mocks.clearViewtime;
    mutate.mockReturnValueOnce(request);
    const label = mode === "views" ? "Clear API views" : "Clear API viewtime";
    render(<Menus />);
    await openFirstMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: label }));
    await waitFor(() => expect(mutate).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await openFirstMenu();
    const item = screen.getByRole("menuitem", { name: label });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(
      screen
        .getByRole("menuitem", { name: "Archive" })
        .getAttribute("aria-disabled"),
    ).not.toBe("true");
    fireEvent.click(item);
    expect(mutate).toHaveBeenCalledOnce();
    await act(() => {
      if (!release) throw new Error("Missing statistics resolver");
      release();
    });
    await waitFor(() => {
      expect(
        screen
          .getByRole("menuitem", { name: label })
          .getAttribute("aria-disabled"),
      ).not.toBe("true");
    });
  },
);
