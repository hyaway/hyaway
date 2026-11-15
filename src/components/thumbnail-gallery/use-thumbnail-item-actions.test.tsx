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
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { IconPhoto } from "@tabler/icons-react";
import { useThumbnailItemActions } from "./use-thumbnail-item-actions";
import {
  ThumbnailItemActionsProvider,
  ThumbnailMenuActionsProvider,
} from "./thumbnail-item-actions-provider";
import { ThumbnailGalleryItemPrimaryAction } from "./thumbnail-gallery-item-frame";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import type * as Router from "@tanstack/react-router";
import type * as Query from "@tanstack/react-query";
import type { FileAction, FileActionsGroup } from "@/hooks/use-file-actions";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import type { FileManagementOperation } from "@/lib/file-management-operations";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import { CanvasType } from "@/integrations/hydrus-api/models";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";

const mocks = vi.hoisted(() => ({
  fileActions: vi.fn(),
  managementActions: vi.fn<() => Record<FileManagementOperation, FileAction>>(),
  fileAction: vi.fn(),
  navigate: vi.fn(),
  setQueue: vi.fn(),
  addToQueue: vi.fn(),
  queueRemaining: 3,
  hide: vi.fn(),
  clearViews: vi.fn(),
  clearViewtime: vi.fn(),
  canEditTimes: true,
  hasSource: true,
  queryClient: { isMutating: vi.fn(() => 0) },
  readMetadata: vi.fn(),
  warning: vi.fn(),
  setRating: vi.fn(),
  updateTag: vi.fn(),
  presetError: undefined as string | undefined,
}));
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof Router>()),
  useNavigate: () => mocks.navigate,
  Link: ({
    to,
    params,
    ref,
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
    />
  ),
}));
vi.mock("@tanstack/react-query", async (original) => ({
  ...(await original<typeof Query>()),
  useQueryClient: () => mocks.queryClient,
  useIsMutating: () => 0,
}));
vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-file-rating-actions", () => ({
  useFileRatingActions: () => ({
    setRating: mocks.setRating,
    getError: () => mocks.presetError,
    isPending: () => false,
    getServiceName: () => "Favourites",
  }),
}));
vi.mock("@/hooks/use-file-tag-actions", () => ({
  useFileTagActions: () => ({
    updateTag: mocks.updateTag,
    getError: () => mocks.presetError,
    isPending: () => false,
    getServiceName: () => "My tags",
  }),
}));
vi.mock("sonner", () => ({ toast: { warning: mocks.warning } }));
vi.mock("@/hooks/use-file-actions", () => ({
  useBoundFileManagementActions: () => mocks.managementActions(),
  useFileOpeningActions: (...args: Array<unknown>) =>
    mocks
      .fileActions(...args)
      .filter(
        (group: FileActionsGroup) =>
          group.id === "navigation" || group.id === "external",
      ),
  useFilePageActions: () => [
    {
      id: "add-to-scratchpad",
      label: "add-to-scratchpad",
      icon: IconPhoto,
      onClick: () => mocks.fileAction("add-to-scratchpad"),
    },
  ],
}));
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({
    reviewFileIds: [1, 42, 99],
    infoMode: "views",
    reviewSource: mocks.hasSource
      ? { type: "remotePage", pageKey: "page" }
      : undefined,
    readMetadata: mocks.readMetadata,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canEditTimes,
    isFetched: true,
  }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueActions: () => ({
    setQueue: mocks.setQueue,
    addToQueue: mocks.addToQueue,
  }),
  useReviewQueueRemaining: () => mocks.queueRemaining,
}));
vi.mock("@/integrations/hydrus-api/queries/file-metadata-cache", () => ({
  hideFileIdsInViewCaches: (...args: Array<unknown>) => mocks.hide(...args),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  FILE_VIEWING_STATISTICS_MUTATION_KEYS: {
    clearViews: ["clearFileViews"],
    clearViewtime: ["clearFileViewtime"],
  },
  useClearFileViewsMutation: () => ({
    mutate: mocks.clearViews,
    isPending: false,
  }),
  useClearFileViewtimeMutation: () => ({
    mutate: mocks.clearViewtime,
    isPending: false,
  }),
}));
vi.mock("./thumbnail-gallery-ratings-menu-content", () => ({
  ThumbnailGalleryRatingsMenuContent: () => null,
}));

const item = {
  file_id: 42,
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
      views: 7,
      viewtime: 19,
      last_viewed_timestamp: null,
    },
  ],
};
const fileLink = { to: "/file/$fileId", params: { fileId: "42" } } as const;

function renderActions(
  data: ThumbnailItemActionData = item,
  hideReviewActions = false,
) {
  return renderHook(() => useThumbnailItemActions(data), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <ThumbnailMenuActionsProvider
        item={data}
        hideReviewActions={hideReviewActions}
      >
        {children}
      </ThumbnailMenuActionsProvider>
    ),
  });
}
const ids = [
  "open-details-new-tab",
  "download",
  "open-new-tab",
  "view-thumbnail",
  "archive",
  "unarchive",
  "delete",
  "undelete",
  "add-to-scratchpad",
];

function disableManagement(operation: FileManagementOperation, reason: string) {
  const management = mocks.managementActions();
  mocks.managementActions.mockReturnValue({
    ...management,
    [operation]: { ...management[operation], disabled: true, title: reason },
  });
}

beforeEach(() => {
  mocks.queueRemaining = 3;
  mocks.canEditTimes = true;
  mocks.hasSource = true;
  mocks.presetError = undefined;
  mocks.readMetadata.mockReturnValue(item);
  const boundAction = (id: string): FileAction => ({
    id: `bound-${id}`,
    label: id === "unarchive" ? "Unarchive" : id,
    icon: IconPhoto,
    onClick: () => mocks.fileAction(id),
  });
  mocks.managementActions.mockReturnValue({
    archive: boundAction("archive"),
    unarchive: boundAction("unarchive"),
    trash: boundAction("delete"),
    untrash: boundAction("undelete"),
  });
  mocks.fileActions.mockReturnValue([
    {
      id: "navigation",
      actions: ids.map((id) => ({
        id,
        label: id,
        icon: IconPhoto,
        onClick: () => mocks.fileAction(id),
      })),
    },
  ] satisfies Array<FileActionsGroup>);
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => actions.reset());
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test.each([
  ["openInNewTab", "open-details-new-tab"],
  ["download", "download"],
  ["openOriginal", "open-new-tab"],
  ["openThumbnail", "view-thumbnail"],
  ["archive", "archive"],
  ["unarchive", "unarchive"],
  ["trash", "delete"],
  ["undelete", "undelete"],
  ["scratchpad", "add-to-scratchpad"],
] as const)("reuses the existing handler for %s", (type, id) => {
  const { result } = renderActions(item);
  result.current.getCommand(type).onClick();
  expect(mocks.fileAction).toHaveBeenCalledExactlyOnceWith(id);
});

test("review commands preserve source and from-here ordering", () => {
  const { result } = renderActions(item);
  result.current.getCommand("newReview").onClick();
  result.current.getCommand("addToReview").onClick();
  expect(mocks.setQueue).toHaveBeenCalledWith([42, 99], {
    type: "remotePage",
    pageKey: "page",
  });
  expect(mocks.addToQueue).toHaveBeenCalledWith([42, 99], {
    type: "remotePage",
    pageKey: "page",
  });
  expect(mocks.navigate).toHaveBeenCalledWith({ to: "/review" });
});

test("clearing a statistic preserves the other and hiding remains source-scoped", () => {
  const { result } = renderActions(item);
  result.current.getCommand("clearViews").onClick();
  result.current.getCommand("clearViewtime").onClick();
  result.current.getCommand("hideFromView").onClick();
  expect(mocks.clearViews).toHaveBeenCalledWith({
    fileId: 42,
    currentViewtime: 19,
  });
  expect(mocks.clearViewtime).toHaveBeenCalledWith({
    fileId: 42,
    currentViews: 7,
  });
  expect(mocks.hide).toHaveBeenCalledWith(mocks.queryClient, [42], {
    type: "remotePage",
    pageKey: "page",
  });
});

test("unavailable actions are disabled and cannot bypass availability guards", () => {
  mocks.fileActions.mockReturnValue([]);
  disableManagement("archive", "No permission to archive or trash files.");
  mocks.queueRemaining = 0;
  mocks.canEditTimes = false;
  const { result } = renderActions(item, true);
  for (const type of [
    "archive",
    "addToReview",
    "newReview",
    "clearViews",
  ] as const) {
    expect(result.current.getCommand(type).disabled).toBe(true);
    result.current.getCommand(type).onClick();
  }
  expect(mocks.fileAction).not.toHaveBeenCalled();
  expect(mocks.addToQueue).not.toHaveBeenCalled();
  expect(mocks.setQueue).not.toHaveBeenCalled();
  expect(mocks.clearViews).not.toHaveBeenCalled();
  expect(mocks.warning).toHaveBeenCalledTimes(4);
});

test("pending and permission-disabled file actions are disabled in both surfaces", () => {
  disableManagement(
    "archive",
    "A file-management operation is already in progress for this file.",
  );
  mocks.fileActions.mockReturnValue([
    {
      id: "management",
      actions: [
        {
          id: "archive",
          label: "Archive",
          icon: IconPhoto,
          isPending: true,
          onClick: mocks.fileAction,
        },
      ],
    },
  ]);
  const { result } = renderActions(item);
  expect(
    result.current.actionGroups
      .find((group) => group.id === "management")
      ?.actions.find((action) => action.label === "archive")?.disabled,
  ).toBe(true);
  expect(result.current.getCommand("archive").disabled).toBe(true);
});

test("never clears unknown viewing statistics using fabricated preservation values", () => {
  mocks.readMetadata.mockReturnValue({
    ...item,
    file_viewing_statistics: undefined,
  });
  const { result } = renderActions({
    ...item,
    file_viewing_statistics: undefined,
  });
  expect(result.current.getCommand("clearViews").disabled).toBe(true);
  expect(result.current.getCommand("clearViewtime").disabled).toBe(true);
  result.current.getCommand("clearViews").onClick();
  result.current.getCommand("clearViewtime").onClick();
  expect(mocks.clearViews).not.toHaveBeenCalled();
  expect(mocks.clearViewtime).not.toHaveBeenCalled();
});

test("source-less views cannot hide files and an empty queue cannot be appended to", () => {
  mocks.hasSource = false;
  mocks.queueRemaining = 0;
  const { result } = renderActions(item);
  expect(result.current.getCommand("hideFromView").disabled).toBe(true);
  expect(result.current.getCommand("addToReview").disabled).toBe(true);
  expect(result.current.getCommand("newReview").disabled).toBe(false);
  result.current.getCommand("hideFromView").onClick();
  result.current.getCommand("addToReview").onClick();
  expect(mocks.hide).not.toHaveBeenCalled();
  expect(mocks.addToQueue).not.toHaveBeenCalled();
});

function renderConfigured(
  primary: ThumbnailAction,
  secondary: ThumbnailAction,
  button?: ThumbnailAction,
  width = 200,
) {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => {
    actions.setAction("primary", primary);
    actions.setAction("secondary", secondary);
    if (button) actions.addAction(button);
  });
  render(
    <ThumbnailItemActionsProvider item={item}>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={width}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        primaryAction={primary}
        secondaryAction={secondary}
        buttons={
          button ? [{ id: "button", trigger: "button", action: button }] : []
        }
        contextMenu={(anchor) => (
          <ContextMenuContent anchor={anchor}>
            <ContextMenuItem>File action</ContextMenuItem>
          </ContextMenuContent>
        )}
      />
    </ThumbnailItemActionsProvider>,
  );
}

test("primary, secondary and button commands execute through the same runtime", () => {
  renderConfigured(
    { type: "archive" },
    { type: "clearViews" },
    { type: "hideFromView" },
  );
  const primary = screen.getByRole("button", { name: "File 42" });
  fireEvent.click(primary);
  fireEvent.contextMenu(primary);
  fireEvent.click(
    screen.getByRole("button", { name: "Hide from view for File 42" }),
  );
  expect(mocks.fileAction).toHaveBeenCalledWith("archive");
  expect(mocks.clearViews).toHaveBeenCalledWith({
    fileId: 42,
    currentViewtime: 19,
  });
  expect(mocks.hide).toHaveBeenCalledOnce();
});

test("a command in overflow retains the same handler", async () => {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => actions.addAction({ type: "archive" }));
  render(
    <ThumbnailItemActionsProvider item={item}>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={52}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        secondaryAction={{ type: "none" }}
        buttons={[
          { id: "open", trigger: "button", action: { type: "open" } },
          { id: "archive", trigger: "button", action: { type: "archive" } },
        ]}
      />
    </ThumbnailItemActionsProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: "archive" }));
  expect(mocks.fileAction).toHaveBeenCalledExactlyOnceWith("archive");
});

test("disabled primary commands explain why they cannot execute", () => {
  mocks.fileActions.mockReturnValue([]);
  disableManagement("archive", "No permission to archive or trash files.");
  renderConfigured({ type: "archive" }, { type: "none" });
  const primary = screen.getByRole("button", { name: "File 42" });
  expect(primary.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(primary);
  expect(mocks.warning).toHaveBeenCalledOnce();
  expect(mocks.fileAction).not.toHaveBeenCalled();
});

test("unavailable button commands expose a reason instead of running a different action", () => {
  mocks.fileActions.mockReturnValue([]);
  disableManagement(
    "unarchive",
    "This file is already in the inbox or cannot be unarchived.",
  );
  renderConfigured({ type: "open" }, { type: "none" }, { type: "unarchive" });
  const button = screen.getByRole("button", { name: "Unarchive for File 42" });
  expect(button.hasAttribute("disabled")).toBe(true);
  expect(button.getAttribute("aria-description")).toContain(
    "already in the inbox",
  );
  fireEvent.click(button);
  expect(mocks.fileAction).not.toHaveBeenCalled();
});

test("context menu reuses the item's runtime instead of registering another set of hooks", () => {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => actions.setAction("primary", { type: "archive" }));
  render(
    <ThumbnailItemActionsProvider item={item}>
      <ContextMenu defaultOpen>
        <ThumbnailGalleryItemContextMenu item={item} />
      </ContextMenu>
    </ThumbnailItemActionsProvider>,
  );
  expect(mocks.managementActions).toHaveBeenCalledOnce();
});

test("management commands use explicit operations without inspecting menu IDs or presence", () => {
  mocks.fileActions.mockReturnValue([]);
  const { result } = renderActions(item);
  for (const [command, operation] of [
    ["archive", "archive"],
    ["unarchive", "unarchive"],
    ["trash", "trash"],
    ["undelete", "untrash"],
  ] as const) {
    const bound = mocks.managementActions()[operation];
    expect(result.current.getCommand(command).id).toBe(bound.id);
    expect(result.current.getCommand(command).disabled).toBe(false);
    result.current.getCommand(command).onClick();
  }
  expect(mocks.fileAction.mock.calls).toEqual([
    ["archive"],
    ["unarchive"],
    ["delete"],
    ["undelete"],
  ]);
});

test.each(["primary", "secondary", "button", "overflow"] as const)(
  "configured rating and tag operations retain their parameters through %s activation",
  async (trigger) => {
    const rating: ThumbnailAction = {
      type: "rating",
      operation: { type: "set", serviceKey: "likes", value: true },
    };
    const tag: ThumbnailAction = {
      type: "tag",
      operation: { type: "remove", serviceKey: "tags", tag: "reviewed" },
    };
    for (const action of [rating, tag]) {
      cleanup();
      const setters = renderHook(useThumbnailInteractionSettingsActions).result
        .current;
      act(() => setters.reset());
      if (trigger !== "overflow") {
        renderConfigured(
          trigger === "primary" ? action : { type: "open" },
          trigger === "secondary" ? action : { type: "none" },
          trigger === "button" ? action : undefined,
        );
      } else {
        act(() => setters.addAction(action));
        render(
          <ThumbnailItemActionsProvider item={item}>
            <ThumbnailGalleryItemPrimaryAction
              fileLink={fileLink}
              width={52}
              itemIndex={0}
              tabIndex={0}
              aria-label="File 42"
              secondaryAction={{ type: "none" }}
              buttons={[
                { id: "open", trigger: "button", action: { type: "open" } },
                { id: "configured", trigger: "button", action },
              ]}
            />
          </ThumbnailItemActionsProvider>,
        );
      }
      if (trigger === "primary")
        fireEvent.click(screen.getByRole("button", { name: "File 42" }));
      else if (trigger === "secondary")
        fireEvent.contextMenu(screen.getByRole("link", { name: "File 42" }));
      else if (trigger === "button")
        fireEvent.click(
          screen.getByRole("button", {
            name: /Like · Favourites for File 42|Remove tag: reviewed · My tags for File 42/,
          }),
        );
      else {
        fireEvent.click(
          screen.getByRole("button", { name: "More actions for File 42" }),
        );
        fireEvent.click(
          await screen.findByRole("menuitem", {
            name: /Like · Favourites|Remove tag: reviewed · My tags/,
          }),
        );
      }
    }
    expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith(
      { type: "set", serviceKey: "likes", value: true },
      42,
    );
    expect(mocks.updateTag).toHaveBeenCalledExactlyOnceWith(
      { type: "remove", serviceKey: "tags", tag: "reviewed" },
      42,
    );
  },
);

test("incomplete and unavailable configured actions explain why they cannot execute", () => {
  renderConfigured(
    { type: "rating", operation: { type: "set", serviceKey: "likes" } },
    { type: "none" },
  );
  const button = screen.getByRole("button", { name: "File 42" });
  expect(button.getAttribute("aria-description")).toBe(
    "Choose a rating value.",
  );
  fireEvent.click(button);
  expect(mocks.setRating).not.toHaveBeenCalled();
  cleanup();
  mocks.presetError = "The selected local tag domain is unavailable.";
  renderConfigured(
    {
      type: "tag",
      operation: { type: "add", serviceKey: "missing", tag: "reviewed" },
    },
    { type: "none" },
  );
  fireEvent.click(screen.getByRole("button", { name: "File 42" }));
  expect(mocks.warning).toHaveBeenLastCalledWith(mocks.presetError);
  expect(mocks.updateTag).not.toHaveBeenCalled();
});

test("different rating buttons retain independent values in one shared family", () => {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const like: ThumbnailAction = {
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: true },
  };
  const dislike: ThumbnailAction = {
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: false },
  };
  act(() => {
    actions.addAction(like);
    actions.addAction(dislike);
  });
  render(
    <ThumbnailItemActionsProvider item={item}>
      <ThumbnailGalleryItemPrimaryAction
        fileLink={fileLink}
        width={200}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        secondaryAction={{ type: "none" }}
        buttons={[
          { id: "like", trigger: "button", action: like },
          { id: "dislike", trigger: "button", action: dislike },
        ]}
      />
    </ThumbnailItemActionsProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Dislike · Favourites for File 42" }),
  );
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith(
    { type: "set", serviceKey: "likes", value: false },
    42,
  );
});
