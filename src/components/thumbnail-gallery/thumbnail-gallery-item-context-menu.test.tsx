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
import type * as Router from "@tanstack/react-router";
import type {
  BoundFileManagementActions,
  FileActionsGroup,
} from "@/hooks/use-file-actions";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";
import {
  getCachedInfiniteFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { CanvasType, Permission } from "@/integrations/hydrus-api/models";
import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";

vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("./thumbnail-gallery-ratings-menu-content", () => ({
  ThumbnailGalleryRatingsMenuContent: ({
    item,
  }: {
    item: { file_id: number };
  }) => <div>Rating controls for {item.file_id}</div>,
}));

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
    fileActions: vi.fn<() => Array<FileActionsGroup> | undefined>(),
    queueRemaining: 0,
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
    canEditTimes: true,
  };
});
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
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
  usePermissions: () => ({
    hasPermission: (permission: Permission) =>
      permission !== Permission.EDIT_FILE_TIMES || mocks.canEditTimes,
    isFetched: true,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueActions: () => ({
    setQueue: mocks.setQueue,
    addToQueue: mocks.addToQueue,
  }),
  useReviewQueueRemaining: () => mocks.queueRemaining,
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
          onError: (error) =>
            mocks.error("Could not clear file views", {
              description:
                error instanceof Error ? error.message : String(error),
            }),
        });
      },
      useClearFileViewtimeMutation: () => {
        mocks.clearViewtimeHook();
        return useMutation({
          mutationKey:
            actual.FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViewtime,
          mutationFn: (options: { fileId: number; currentViews: number }) =>
            mocks.clearViewtime(options),
          onError: (error) =>
            mocks.error("Could not clear file viewtime", {
              description:
                error instanceof Error ? error.message : String(error),
            }),
        });
      },
    };
  },
);
vi.mock("@/hooks/use-file-actions", async () => {
  const { useFileManagementActions } =
    await import("@/hooks/use-file-management-actions");
  return {
    useBoundFileManagementActions: function useBoundFileManagementActions(
      item: FileManagementTarget,
    ): BoundFileManagementActions {
      mocks.fileActions();
      const actions = useFileManagementActions();
      const pending = actions.isPending(item.file_id);
      const bind = (operation: FileManagementOperation) => ({
        id: operation,
        label: operation === "archive" ? "Archive" : operation,
        icon: IconArchive,
        disabled: pending,
        title: pending
          ? "A file-management operation is already in progress for this file."
          : undefined,
        onClick: () => {
          actions.run(operation, item.file_id);
        },
      });
      const managementActions = {
        bind: (select: Parameters<BoundFileManagementActions["bind"]>[0]) => {
          const operation = select(item);
          if (!operation) throw new Error("Missing management test state.");
          return bind(operation);
        },
      };
      return managementActions;
    },
    useFileOpeningActions: () =>
      (mocks.fileActions() ?? []).filter(
        (group) => group.id === "navigation" || group.id === "external",
      ),
    useFilePageActions: () => [],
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
  mocks.queueRemaining = 0;
  mocks.fileActions.mockReturnValue(undefined);
  mocks.canEditTimes = true;
  activeMutationSubscriptions = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(getInfiniteFileMetadataQueryKey([42, 43]), {
    pages: [
      {
        metadata: [
          {
            file_id: 42,
            is_inbox: true,
            file_viewing_statistics: [
              {
                canvas_type: CanvasType.CLIENT_API,
                canvas_type_pretty: "Client API",
                views: 5,
                viewtime: 1.25,
                last_viewed_timestamp: null,
              },
            ],
          },
        ],
      },
    ],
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

test("review-from-here uses gallery ordering and navigates to Review", async () => {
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

test("groups both review commands when the queue can be appended to", async () => {
  mocks.queueRemaining = 3;
  render(<Menus />);
  await openFirstMenu();
  expect(
    screen.queryByRole("menuitem", { name: "New review from here" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Review" }));
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Add to review from here" }),
  );
  expect(mocks.addToQueue).toHaveBeenCalledWith(
    [42, 43],
    mocks.context.reviewSource,
  );
  expect(mocks.navigate).toHaveBeenCalledWith({ to: "/review" });
});

test("mounts rating controls only while their submenu is open", async () => {
  render(<Menus />);
  await openFirstMenu();
  expect(screen.queryByText("Rating controls for 42")).toBeNull();
  fireEvent.click(screen.getByRole("menuitem", { name: "Ratings" }));
  const content = await screen.findByText("Rating controls for 42");
  fireEvent.keyDown(content, { key: "ArrowLeft" });
  await waitFor(() =>
    expect(screen.queryByText("Rating controls for 42")).toBeNull(),
  );
});

test("keeps opening and download commands inside the Open submenu", async () => {
  const download = vi.fn();
  mocks.fileActions.mockReturnValue([
    {
      id: "navigation",
      actions: [
        {
          id: "open-details-new-tab",
          label: "Open in new tab",
          icon: IconArchive,
          onClick: vi.fn(),
        },
      ],
    },
    {
      id: "external",
      actions: [
        {
          id: "download",
          label: "Download",
          icon: IconArchive,
          onClick: download,
        },
      ],
    },
  ]);
  render(<Menus />);
  fireEvent.contextMenu(screen.getByRole("button", { name: "File 0" }));
  const open = await screen.findByRole("menuitem", { name: "Open" });
  expect(screen.queryByRole("menuitem", { name: "Download" })).toBeNull();
  fireEvent.click(open);
  expect(
    await screen.findByRole("menuitem", { name: "Open in new tab" }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("menuitem", { name: "Download" }));
  expect(download).toHaveBeenCalledOnce();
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

test("clear actions read the owning query rather than the item's rendered statistics", async () => {
  mocks.context.infoMode = "views";
  render(<Menus />);
  await openFirstMenu();
  client.setQueryData(getInfiniteFileMetadataQueryKey([42, 43]), {
    pages: [
      {
        metadata: [
          {
            file_id: 42,
            file_viewing_statistics: [
              {
                canvas_type: CanvasType.CLIENT_API,
                canvas_type_pretty: "Client API",
                views: 8,
                viewtime: 25.75,
                last_viewed_timestamp: null,
              },
            ],
          },
        ],
      },
    ],
    pageParams: [0],
  });
  fireEvent.click(screen.getByRole("menuitem", { name: "Clear API views" }));
  await waitFor(() =>
    expect(mocks.clearViews).toHaveBeenCalledExactlyOnceWith({
      fileId: 42,
      currentViewtime: 25.75,
    }),
  );
  expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
});

test.each(["missing permission", "missing metadata"] as const)(
  "clear actions retain an explicit disabled reason for %s",
  async (reason) => {
    mocks.context.infoMode = "views";
    if (reason === "missing permission") mocks.canEditTimes = false;
    else
      client.removeQueries({
        queryKey: getInfiniteFileMetadataQueryKey([42, 43]),
      });
    render(<Menus />);
    await openFirstMenu();
    const item = screen.getByRole("menuitem", { name: "Clear API views" });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.getAttribute("title")).toBe(
      reason === "missing permission"
        ? "No permission to edit file viewing statistics."
        : "Load the current viewing statistics before clearing them.",
    );
    fireEvent.click(item);
    expect(mocks.clearViews).not.toHaveBeenCalled();
  },
);

test("clear failures still report feedback after closing the menu", async () => {
  mocks.context.infoMode = "views";
  const error = new Error("Hydrus rejected the clear");
  mocks.clearViews.mockRejectedValueOnce(error);
  render(<Menus />);
  await openFirstMenu();
  fireEvent.click(screen.getByRole("menuitem", { name: "Clear API views" }));
  await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not clear file views",
      { description: error.message },
    ),
  );
});

test.each(["views", "viewtime"] as const)(
  "a pending %s clear disables the opposite clear when reopening another display mode",
  async (mode) => {
    mocks.context.infoMode = mode;
    let release: (() => void) | undefined;
    const request = new Promise<void>((resolve) => {
      release = resolve;
    });
    const active = mode === "views" ? mocks.clearViews : mocks.clearViewtime;
    const other = mode === "views" ? mocks.clearViewtime : mocks.clearViews;
    active.mockReturnValueOnce(request);
    render(<Menus />);
    await openFirstMenu();
    fireEvent.click(
      screen.getByRole("menuitem", {
        name: mode === "views" ? "Clear API views" : "Clear API viewtime",
      }),
    );
    await waitFor(() => expect(active).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    mocks.context.infoMode = mode === "views" ? "viewtime" : "views";
    await openFirstMenu();
    const item = screen.getByRole("menuitem", {
      name: mode === "views" ? "Clear API viewtime" : "Clear API views",
    });
    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.getAttribute("title")).toBe(
      "A viewing-statistics clear is already in progress for this file.",
    );
    fireEvent.click(item);
    expect(other).not.toHaveBeenCalled();
    await act(() => {
      if (!release) throw new Error("Missing resolver");
      release();
    });
    await waitFor(() =>
      expect(item.getAttribute("aria-disabled")).not.toBe("true"),
    );
  },
);
