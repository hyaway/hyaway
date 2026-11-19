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
import { useFileItemActions } from "@/components/file-actions/file-action-executor";
import { CanvasType, ServiceType } from "@/integrations/hydrus-api/models";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActions } from "@/stores/quick-actions-store";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui-primitives/context-menu";
import { ThumbnailActionsProvider } from "./thumbnail-actions-provider";
import { ThumbnailGalleryItemPrimaryAction } from "./thumbnail-gallery-item-frame";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import type * as Router from "@tanstack/react-router";
import type * as Query from "@tanstack/react-query";
import type {
  BoundFileManagementActions,
  FileAction,
} from "@/hooks/use-file-actions";
import type { FileItemActionData } from "@/components/file-actions/file-action-executor";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { QuickAction } from "@/lib/quick-actions";

const mocks = vi.hoisted(() => ({
  fileActions: vi.fn(),
  managementFactory: vi.fn(),
  managementActions: vi.fn<() => BoundFileManagementActions>(),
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
  queryClient: {
    isMutating: vi.fn(() => 0),
    getMutationCache: () => ({
      subscribe: () => () => {},
      findAll: () => [],
    }),
  },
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
    toggleRating: mocks.setRating,
    getService: () => ({
      name: "Favourites",
      type: ServiceType.RATING_LIKE,
      type_pretty: "like/dislike",
      star_shape: "heart",
    }),
    getError: () => mocks.presetError,
    isPendingNow: () => false,
    getServiceName: () => "Favourites",
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/service-rating-svg", () => ({
  useServiceRatingSvgQuery: () => ({ data: undefined, isLoading: false }),
}));
vi.mock("@/hooks/use-file-tag-actions", () => ({
  useFileTagActions: () => ({
    updateTag: mocks.updateTag,
    getError: () => mocks.presetError,
    isPending: () => false,
    isPendingNow: () => false,
    getServiceName: () => "My tags",
  }),
}));
vi.mock("sonner", () => ({ toast: { warning: mocks.warning } }));
vi.mock("@/hooks/use-file-actions", () => ({
  useFileManagementActionFactory: () => {
    mocks.managementFactory();
    return { forFile: () => mocks.managementActions() };
  },
  useFileOpeningActionFactory: () => () => mocks.fileActions(),
  useFilePageActionFactory: () => () => ({
    id: "add-to-scratchpad",
    label: "add-to-scratchpad",
    icon: IconPhoto,
    onClick: () => mocks.fileAction("add-to-scratchpad"),
  }),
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
vi.mock("@/components/file-actions/file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => null,
}));

const item = {
  file_id: 42,
  hash: "a".repeat(64),
  is_inbox: true,
  is_trashed: false,
  is_deleted: false,
  mime: "image/png",
  ext: "png",
  filetype_human: "PNG",
  ratings: { likes: null },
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

function TestPrimaryAction(
  props: React.ComponentProps<typeof ThumbnailGalleryItemPrimaryAction>,
) {
  const commands = useFileItemActions(item);
  return <ThumbnailGalleryItemPrimaryAction {...props} commands={commands} />;
}

function renderActions(
  data: FileItemActionData = item,
  hideReviewActions = false,
) {
  return renderHook(() => useFileItemActions(data, hideReviewActions), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <ThumbnailActionsProvider surface="gallery">
        {children}
      </ThumbnailActionsProvider>
    ),
  });
}
function disableManagement(reason: string) {
  const management = mocks.managementActions();
  const disable = (action: FileAction) => ({
    ...action,
    disabled: true,
    title: reason,
  });
  mocks.managementActions.mockReturnValue({
    ...management,
    archive: disable(management.archive),
    trash: disable(management.trash),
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
  const management = {
    archive: boundAction("archive"),
    trash: boundAction("delete"),
  };
  mocks.managementActions.mockReturnValue({
    ...management,
  });
  const openingAction = (id: string): FileAction => ({
    id,
    label: id,
    icon: IconPhoto,
    onClick: () => mocks.fileAction(id),
  });
  mocks.fileActions.mockReturnValue({
    openInNewTab: openingAction("open-details-new-tab"),
    download: openingAction("download"),
    openOriginal: openingAction("open-new-tab"),
    openThumbnail: openingAction("view-thumbnail"),
  });
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quick = renderHook(useQuickActions).result.current;
  act(() => {
    actions.reset();
    quick.reset();
  });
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
  ["trash", "delete"],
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
  disableManagement("No permission to archive or trash files.");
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

test("pending file actions remain disabled", () => {
  disableManagement(
    "A file-management operation is already in progress for this file.",
  );
  const { result } = renderActions(item);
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
  button?: QuickAction,
  width = 200,
) {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  const quick = renderHook(useQuickActions).result.current;
  act(() => {
    actions.setPrimaryAction(primary);
    actions.setSecondaryAction(secondary);
    if (button) quick.addButton(button);
  });
  render(
    <ThumbnailActionsProvider surface="gallery">
      <TestPrimaryAction
        fileLink={fileLink}
        width={width}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        primaryAction={primary}
        secondaryAction={secondary}
        buttons={button ? [{ id: "button", action: button }] : []}
        contextMenu={(anchor) => (
          <ContextMenuContent anchor={anchor}>
            <ContextMenuItem>File action</ContextMenuItem>
          </ContextMenuContent>
        )}
      />
    </ThumbnailActionsProvider>,
  );
}

test.each([
  ["add", "Add", "tag-plus"],
  ["remove", "Remove", "tag-minus"],
] as const)(
  "thumbnail tag buttons show the %s operation icon",
  (type, label, icon) => {
    renderConfigured(
      { type: "none" },
      { type: "none" },
      {
        type: "tag",
        operation: { type, serviceKey: "tags", tag: "reviewed" },
      },
    );
    const button = screen.getByRole("button", {
      name: `${label} "reviewed" ${type === "add" ? "to" : "from"} My tags for File 42`,
    });
    expect(button.querySelector(`.tabler-icon-${icon}`)).not.toBeNull();
  },
);

test("Pick rating buttons use the configured service icon without selecting a rating", () => {
  renderConfigured(
    { type: "none" },
    { type: "none" },
    { type: "ratingMenu", serviceKey: "likes" },
  );
  const button = screen.getByRole("button", {
    name: "Pick Favourites rating for File 42",
  });
  expect(button.querySelector(".tabler-icon-heart")).not.toBeNull();
  expect(button.title).toBe("Pick Favourites rating");
  expect(button.hasAttribute("aria-pressed")).toBe(false);
  expect(mocks.setRating).not.toHaveBeenCalled();
});

test("primary, secondary and button commands execute through the same runtime", () => {
  renderConfigured(
    { type: "archive" },
    { type: "trash" },
    { type: "hideFromView" },
  );
  const primary = screen.getByRole("button", { name: "File 42" });
  fireEvent.click(primary);
  fireEvent.contextMenu(primary);
  fireEvent.click(
    screen.getByRole("button", { name: "Hide from view for File 42" }),
  );
  expect(mocks.fileAction).toHaveBeenCalledWith("archive");
  expect(mocks.fileAction).toHaveBeenCalledWith("delete");
  expect(mocks.hide).toHaveBeenCalledOnce();
});

test("a command in overflow retains the same handler", async () => {
  const actions = renderHook(useQuickActions).result.current;
  act(() => actions.addButton({ type: "archive" }));
  render(
    <ThumbnailActionsProvider surface="gallery">
      <TestPrimaryAction
        fileLink={fileLink}
        width={52}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        secondaryAction={{ type: "none" }}
        buttons={[
          { id: "open", action: { type: "open" } },
          { id: "archive", action: { type: "archive" } },
        ]}
      />
    </ThumbnailActionsProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "More actions for File 42" }),
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: "archive" }));
  expect(mocks.fileAction).toHaveBeenCalledExactlyOnceWith("archive");
});

test("disabled primary commands explain why they cannot execute", () => {
  disableManagement("No permission to archive or trash files.");
  renderConfigured({ type: "archive" }, { type: "none" });
  const primary = screen.getByRole("button", { name: "File 42" });
  expect(primary.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(primary);
  expect(mocks.warning).toHaveBeenCalledOnce();
  expect(mocks.fileAction).not.toHaveBeenCalled();
});

test("unavailable adaptive buttons explain their reason without dispatching", () => {
  disableManagement("No permission to archive or trash files.");
  renderConfigured({ type: "open" }, { type: "none" }, { type: "archive" });
  const button = screen.getByRole("button", { name: "archive for File 42" });
  expect(button.hasAttribute("disabled")).toBe(true);
  expect(button.getAttribute("aria-description")).toContain("No permission");
  fireEvent.click(button);
  expect(mocks.fileAction).not.toHaveBeenCalled();
});

test("context menu reuses the surface executor instead of mounting another factory", () => {
  const actions = renderHook(useThumbnailInteractionSettingsActions).result
    .current;
  act(() => actions.setPrimaryAction({ type: "archive" }));
  render(
    <ThumbnailActionsProvider surface="gallery">
      <ContextMenu defaultOpen>
        <ThumbnailGalleryItemContextMenu item={item} />
      </ContextMenu>
    </ThumbnailActionsProvider>,
  );
  expect(mocks.managementFactory).toHaveBeenCalledOnce();
});

test("grouped quick actions preserve links, configured ratings, and disabled reasons", async () => {
  const actions = renderHook(useQuickActions).result.current;
  act(() => {
    actions.addButton({ type: "open" });
    actions.addButton({
      type: "rating",
      operation: { type: "set", serviceKey: "likes", value: true },
    });
    actions.addButton({ type: "rating" });
  });
  render(
    <ThumbnailActionsProvider surface="gallery">
      <ContextMenu defaultOpen>
        <ThumbnailGalleryItemContextMenu item={item} fileLink={fileLink} />
      </ContextMenu>
    </ThumbnailActionsProvider>,
  );

  expect(
    screen.queryByRole("menuitem", { name: "Add to Favourites" }),
  ).toBeNull();
  fireEvent.click(
    await screen.findByRole("menuitem", { name: "Quick actions" }),
  );
  expect(
    (
      await screen.findByRole("menuitem", { name: "Open details" })
    ).getAttribute("href"),
  ).toBe("/file/42");
  const incomplete = screen.getByRole("menuitem", { name: "Quick rate" });
  expect(incomplete.getAttribute("aria-disabled")).toBe("true");
  expect(incomplete.getAttribute("title")).toBeTruthy();
  fireEvent.click(incomplete);
  expect(mocks.setRating).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("menuitem", { name: "Add to Favourites" }));
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith(
    { type: "set", serviceKey: "likes", value: true },
    42,
  );
});

test("management commands resolve without inspecting menu IDs or presence", () => {
  const { result } = renderActions(item);
  for (const [command, bound] of [
    ["archive", mocks.managementActions().archive],
    ["trash", mocks.managementActions().trash],
  ] as const) {
    expect(result.current.getCommand(command).id).toBe(bound.id);
    expect(result.current.getCommand(command).disabled).toBe(false);
    result.current.getCommand(command).onClick();
  }
  expect(mocks.fileAction.mock.calls).toEqual([["archive"], ["delete"]]);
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
      const quick = renderHook(useQuickActions).result.current;
      act(() => {
        setters.reset();
        quick.reset();
      });
      if (trigger !== "overflow") {
        renderConfigured(
          trigger === "primary" ? action : { type: "open" },
          trigger === "secondary" ? action : { type: "none" },
          trigger === "button" ? action : undefined,
        );
      } else {
        act(() => quick.addButton(action));
        render(
          <ThumbnailActionsProvider surface="gallery">
            <TestPrimaryAction
              fileLink={fileLink}
              width={52}
              itemIndex={0}
              tabIndex={0}
              aria-label="File 42"
              secondaryAction={{ type: "none" }}
              buttons={[
                { id: "open", action: { type: "open" } },
                { id: "configured", action },
              ]}
            />
          </ThumbnailActionsProvider>,
        );
      }
      if (trigger === "primary")
        fireEvent.click(screen.getByRole("button", { name: "File 42" }));
      else if (trigger === "secondary")
        fireEvent.contextMenu(screen.getByRole("link", { name: "File 42" }));
      else if (trigger === "button")
        fireEvent.click(
          screen.getByRole("button", {
            name: /Add to Favourites for File 42|Remove "reviewed" from My tags for File 42/,
          }),
        );
      else {
        fireEvent.click(
          screen.getByRole("button", { name: "More actions for File 42" }),
        );
        fireEvent.click(
          await screen.findByRole("menuitem", {
            name: /Add to Favourites|Remove "reviewed" from My tags/,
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
  const actions = renderHook(useQuickActions).result.current;
  const like: ThumbnailAction = {
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: true },
  };
  const dislike: ThumbnailAction = {
    type: "rating",
    operation: { type: "set", serviceKey: "likes", value: false },
  };
  act(() => {
    actions.addButton(like);
    actions.addButton(dislike);
  });
  render(
    <ThumbnailActionsProvider surface="gallery">
      <TestPrimaryAction
        fileLink={fileLink}
        width={200}
        itemIndex={0}
        tabIndex={0}
        aria-label="File 42"
        secondaryAction={{ type: "none" }}
        buttons={[
          { id: "like", action: like },
          { id: "dislike", action: dislike },
        ]}
      />
    </ThumbnailActionsProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "Dislike in Favourites for File 42",
    }),
  );
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith(
    { type: "set", serviceKey: "likes", value: false },
    42,
  );
});
