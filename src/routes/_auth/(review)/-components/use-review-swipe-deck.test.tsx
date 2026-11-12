// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useReviewBindings, useReviewSwipeDeck } from "./review-swipe-deck";
import type { ReactNode } from "react";
import type * as RatingQueries from "@/integrations/hydrus-api/queries/ratings";
import type * as ManagementQueries from "@/integrations/hydrus-api/queries/manage-files";
import type * as TagQueries from "@/integrations/hydrus-api/queries/tags";
import type {
  FileMetadata,
  LikeRatingServiceInfo,
  LocalTagServiceInfo,
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";
import type { ValidRatingSecondarySwipeAction } from "@/stores/review-settings-store";
import * as RatingOperations from "@/hooks/use-file-rating-operations";
import {
  ContentUpdateAction,
  Permission,
  ServiceType,
  TagStatus,
} from "@/integrations/hydrus-api/models";
import {
  useReviewQueueActions,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";

const mocks = vi.hoisted(() => {
  const metadata: {
    is_inbox: boolean;
    is_trashed: boolean;
    is_deleted: boolean;
    ratings?: Record<string, RatingValue>;
    tags?: FileMetadata["tags"];
  } = { is_inbox: true, is_trashed: false, is_deleted: false };
  return {
    archive: vi.fn(),
    trash: vi.fn(),
    unarchive: vi.fn(),
    undelete: vi.fn(),
    rate: vi.fn(),
    tags: vi.fn(),
    keyboard: vi.fn(),
    ratingServices: new Array<[string, RatingServiceInfo]>(),
    tagServices: new Array<[string, LocalTagServiceInfo]>(),
    ratingsByKey: new Map<string, RatingServiceInfo>(),
    tagsByKey: new Map<string, LocalTagServiceInfo>(),
    readOnly: new Set<string>(),
    canManage: true,
    canRate: true,
    canTag: true,
    hasMetadata: true,
    metadata,
    error: vi.fn(),
  };
});
vi.mock("./use-review-keyboard-shortcuts", () => ({
  useReviewKeyboardShortcuts: mocks.keyboard,
}));
vi.mock("./review-card-content", () => ({ ReviewCardContent: () => null }));
vi.mock("./review-swipe-card", () => ({ ReviewSwipeCard: () => null }));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  usePrefetchFileImage: () => {},
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  getFileMetadata: () => Promise.resolve({ metadata: [] }),
  setRating: mocks.rate,
  archiveFiles: mocks.archive,
  unarchiveFiles: mocks.unarchive,
  deleteFiles: mocks.trash,
  undeleteFiles: mocks.undelete,
  updateFileTags: mocks.tags,
}));
vi.mock(
  "@/integrations/hydrus-api/queries/manage-files",
  async (importOriginal) => {
    const actual = await importOriginal<typeof ManagementQueries>();
    return {
      ...actual,
      useGetSingleFileMetadata: (fileId: number) => {
        const client = useQueryClient();
        return {
          data: mocks.hasMetadata
            ? client.getQueryData<typeof mocks.metadata & { file_id: number }>([
                "getSingleFileMetadata",
                fileId,
              ])
            : undefined,
        };
      },
    };
  },
);
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    isFetched: true,
    hasPermission: (permission: Permission) =>
      permission === Permission.EDIT_FILE_RATINGS
        ? mocks.canRate
        : permission === Permission.EDIT_FILE_TAGS
          ? mocks.canTag
          : mocks.canManage,
  }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({
    hideFilteredFiles: false,
    hideFilteredFilesEvenWhenSkipped: false,
    hideTrashedFiles: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/ratings", async (importOriginal) => {
  const actual = await importOriginal<typeof RatingQueries>();
  return {
    ...actual,
    useCanEditFileRatings: () => mocks.canRate,
  };
});
vi.mock("@/integrations/hydrus-api/queries/tags", async (importOriginal) => ({
  ...(await importOriginal<typeof TagQueries>()),
  useCanEditFileTags: () => mocks.canTag,
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({
    status: "success",
    data: {
      services: Object.fromEntries([...mocks.ratingsByKey, ...mocks.tagsByKey]),
    },
  }),
  useLocalTagServices: () => ({
    localTagServices: mocks.tagServices,
    localTagServicesByKey: mocks.tagsByKey,
    isFetched: true,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({
    ratingServices: mocks.ratingServices,
    ratingServicesByKey: mocks.ratingsByKey,
    isFetched: true,
  }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => mocks.readOnly,
}));

vi.setConfig({ testTimeout: 2000, hookTimeout: 2000 });
let actions: ReturnType<typeof useReviewQueueActions>;
let settings: ReturnType<typeof useReviewSettingsActions>;
let queryClient: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  for (const mutation of [
    mocks.archive,
    mocks.trash,
    mocks.unarchive,
    mocks.undelete,
    mocks.rate,
    mocks.tags,
  ]) {
    mutation.mockReset().mockResolvedValue(undefined);
  }
  mocks.canManage = true;
  mocks.canRate = true;
  mocks.canTag = true;
  mocks.ratingServices.length = 0;
  mocks.ratingsByKey.clear();
  mocks.tagServices.length = 0;
  mocks.tagsByKey.clear();
  mocks.readOnly.clear();
  mocks.hasMetadata = true;
  mocks.metadata = { is_inbox: true, is_trashed: false, is_deleted: false };
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  actions = renderHook(useReviewQueueActions).result.current;
  settings = renderHook(useReviewSettingsActions).result.current;
  act(() => {
    settings.resetBindings();
    settings.setImmersiveMode(false);
    settings.setBinding("left", { fileAction: "archive" });
    settings.setBinding("right", { fileAction: "trash" });
    actions.setQueue([42, 43]);
  });
});
afterEach(() => {
  cleanup();
  act(() => {
    settings.resetBindings();
    settings.setImmersiveMode(false);
    actions.clearQueue();
  });
  queryClient.clear();
});
function setup() {
  if (mocks.hasMetadata) {
    for (const fileId of [42, 43]) {
      queryClient.setQueryData(["getSingleFileMetadata", fileId], {
        file_id: fileId,
        ...mocks.metadata,
      });
    }
  }
  return renderHook(useReviewSwipeDeck, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });
}
function expectNoMutations() {
  for (const mock of [
    mocks.archive,
    mocks.trash,
    mocks.unarchive,
    mocks.undelete,
    mocks.rate,
    mocks.tags,
  ])
    expect(mock).not.toHaveBeenCalled();
}

function pendingRequest() {
  let resolve: (() => void) | undefined;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return {
    promise,
    resolve: () => {
      if (!resolve) throw new Error("Missing request resolver");
      resolve();
    },
  };
}

function configureFavourite(ratings: Record<string, RatingValue> | undefined) {
  const service = {
    name: "Favourites",
    type_pretty: "like/dislike rating",
    type: ServiceType.RATING_LIKE,
    star_shape: "heart",
  } satisfies LikeRatingServiceInfo;
  mocks.ratingServices.push(["favorite", service]);
  mocks.ratingsByKey.set("favorite", service);
  mocks.metadata.ratings = ratings;
  act(() => {
    settings.setBinding("up", {
      fileAction: "skip",
      secondaryActions: [
        {
          id: "favourite",
          actionType: "rating",
          type: "setLike",
          serviceKey: "favorite",
          value: true,
        },
      ],
    });
  });
}

function configureRating(
  action: ValidRatingSecondarySwipeAction,
  ratings: Record<string, RatingValue> | undefined,
) {
  configureFavourite(ratings);
  const extraServices = {
    stars: {
      name: "Stars",
      type_pretty: "numerical",
      type: ServiceType.RATING_NUMERICAL,
      star_shape: "fat star",
      min_stars: 0,
      max_stars: 5,
    },
    count: {
      name: "Count",
      type_pretty: "inc/dec",
      type: ServiceType.RATING_INC_DEC,
      star_shape: "incDecServiceIcon",
    },
  } satisfies Record<string, RatingServiceInfo>;
  for (const [key, service] of Object.entries(extraServices)) {
    mocks.ratingServices.push([key, service]);
    mocks.ratingsByKey.set(key, service);
  }
  act(() =>
    settings.setBinding("up", {
      fileAction: "skip",
      secondaryActions: [action],
    }),
  );
}

function configureTags(known = true) {
  const service: LocalTagServiceInfo = {
    name: "Tags",
    type_pretty: "local tags",
    type: ServiceType.LOCAL_TAG_DOMAIN,
  };
  mocks.tagServices.push(["local", service]);
  mocks.tagsByKey.set("local", service);
  mocks.metadata.tags = known
    ? {
        local: {
          display_tags: {},
          storage_tags: { [TagStatus.CURRENT]: ["old", "existing"] },
        },
      }
    : undefined;
  act(() =>
    settings.setBinding("up", {
      fileAction: "archive",
      secondaryActions: [
        {
          id: "add-tag",
          actionType: "tag",
          type: "add",
          serviceKey: "local",
          tag: "reviewed",
        },
        {
          id: "remove-tag",
          actionType: "tag",
          type: "remove",
          serviceKey: "local",
          tag: "old",
        },
        {
          id: "unchanged-tag",
          actionType: "tag",
          type: "add",
          serviceKey: "local",
          tag: "existing",
        },
      ],
    }),
  );
}

async function settleRatings() {
  await waitFor(() =>
    expect(queryClient.isMutating({ mutationKey: ["setRating"] })).toBe(0),
  );
}

test.each(["completed", "ended early", "cleared"])(
  "rejects every retained decision callback when review is %s",
  (reason) => {
    const { result } = setup();
    const callbacks = result.current;
    act(() => {
      if (reason === "completed") {
        for (const fileId of [42, 43])
          actions.recordAction({
            fileId,
            direction: "up",
            fileAction: "skip",
            restore: { fileState: "inbox" },
          });
      } else if (reason === "ended early") actions.skipToEnd();
      else actions.clearQueue();
      callbacks.handleInstantSwipe("left");
      callbacks.handleGestureSwipe("right");
      callbacks.performUndo();
    });
    expectNoMutations();
    expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(
      reason === "completed" ? 2 : 0,
    );
    expect(result.current.canUndo).toBe(false);
    expect(result.current.gesturesEnabled).toBe(false);
    expect(mocks.keyboard.mock.calls.at(-1)?.[4]).toBe(false);
  },
);

test("a stale card callback cannot make a second decision on an already-advanced file", async () => {
  const { result } = setup();
  const callbacks = result.current;
  await act(() => {
    callbacks.handleInstantSwipe("left");
    callbacks.handleGestureSwipe("right");
  });
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  expect(mocks.trash).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
});

test("active Review Undo still works before completion", async () => {
  const { result } = setup();
  await act(() => {
    result.current.handleInstantSwipe("left");
  });
  await act(() => {
    result.current.performUndo();
  });
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  expect(mocks.unarchive).toHaveBeenCalledTimes(1);
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("Review advances before the shared file operation settles", async () => {
  const request = pendingRequest();
  mocks.archive.mockReturnValueOnce(request.promise);
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("left"));
  const history = renderHook(useReviewQueueHistory).result.current;
  expect(history).toHaveLength(1);
  expect(history[0].restore.fileActionDispatched).toBe(true);
  expect(result.current.visibleFileIds[0]).toBe(43);
  await act(() => {
    request.resolve();
  });
});

test("Review uses shared permission checks and never reverses a refused action", () => {
  mocks.canManage = false;
  const { result, rerender } = setup();
  act(() => result.current.handleInstantSwipe("left"));
  expect(mocks.archive).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledWith(
    "No permission to archive or trash files.",
  );
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore,
  ).toMatchObject({ fileActionDispatched: false });
  mocks.canManage = true;
  rerender();
  act(() => result.current.performUndo());
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("already archived trashed files are not archived or unarchived by Review", () => {
  mocks.metadata = { is_inbox: false, is_trashed: true, is_deleted: true };
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("left"));
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore,
  ).toMatchObject({ fileState: "trashed", fileActionDispatched: false });
  act(() => result.current.performUndo());
  expectNoMutations();
});

test("missing metadata still permits best-effort explicit operations", async () => {
  mocks.hasMetadata = false;
  const { result } = setup();
  await act(() => {
    result.current.handleInstantSwipe("left");
  });
  expect(mocks.archive).toHaveBeenCalledWith({ file_id: 42 });
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore,
  ).toMatchObject({ fileState: null, fileActionDispatched: true });
});

test("a retained Review decision reads live management state for execution and history", async () => {
  mocks.metadata = { is_inbox: false, is_trashed: false, is_deleted: false };
  const { result } = setup();
  const swipe = result.current.handleInstantSwipe;
  await act(() => {
    queryClient.setQueryData(["getSingleFileMetadata", 42], {
      file_id: 42,
      is_inbox: true,
      is_trashed: false,
      is_deleted: false,
    });
    swipe("left");
  });
  expect(mocks.archive).toHaveBeenCalledWith({ file_id: 42 });
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore,
  ).toMatchObject({
    fileState: "inbox",
    fileActionDispatched: true,
  });
  await act(() => {
    expect(result.current.performUndo()).toBe(true);
  });
  expect(mocks.unarchive).toHaveBeenCalledWith({ file_id: 42 });
});

test("pending Undo retains history until the shared operation permits it", async () => {
  const request = pendingRequest();
  mocks.archive.mockReturnValueOnce(request.promise);
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("left"));
  act(() => {
    expect(result.current.performUndo()).toBe(false);
  });
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
  await act(() => {
    request.resolve();
  });
  await act(() => {
    expect(result.current.performUndo()).toBe(true);
  });
  expect(mocks.unarchive).toHaveBeenCalledWith({ file_id: 42 });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("failed mutations report an error without rolling back Review advancement", async () => {
  const error = new Error("Archive failed");
  mocks.archive.mockRejectedValueOnce(error);
  const { result } = setup();
  await act(() => {
    result.current.handleInstantSwipe("left");
  });
  expect(mocks.error).toHaveBeenCalledWith("Could not archive file", {
    description: error.message,
  });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
  expect(result.current.visibleFileIds[0]).toBe(43);
});

test("Review Trash and Undo use the same explicit Trash and Untrash executor", async () => {
  const { result } = setup();
  await act(() => {
    result.current.handleInstantSwipe("right");
  });
  expect(mocks.trash).toHaveBeenCalledWith({
    file_id: 42,
    reviewSource: undefined,
  });
  await act(() => {
    result.current.performUndo();
  });
  expect(mocks.undelete).toHaveBeenCalledWith({ file_id: 42 });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("immersive toggling remains independent of the selected file", () => {
  setup();
  const toggle = mocks.keyboard.mock.calls.at(-1)?.[2];
  if (typeof toggle !== "function")
    throw new Error("Immersive callback missing");
  act(() => actions.advance());
  expect(mocks.keyboard.mock.calls.at(-1)?.[2]).toBe(toggle);
  act(() => toggle());
  expect(renderHook(useReviewImmersiveMode).result.current).toBe(true);
});

test("Results can derive editable bindings without subscribing to Review actions", () => {
  const { result } = renderHook(useReviewBindings);
  expect(result.current.bindings.left.fileAction).toBe("archive");
  expect(result.current.bindings.right.fileAction).toBe("trash");
  expect(mocks.keyboard).not.toHaveBeenCalled();
  expectNoMutations();
});

test.each([false, null, true])(
  "Review composes the shared Favourite operation from a prior %s rating",
  async (previousValue) => {
    configureFavourite({ favorite: previousValue });
    const { result } = setup();
    await act(() => {
      result.current.handleInstantSwipe("up");
    });
    await settleRatings();
    const history = renderHook(useReviewQueueHistory).result.current;
    expect(history).toHaveLength(1);
    if (previousValue === true) {
      expect(mocks.rate).not.toHaveBeenCalled();
      expect(history[0].restore.ratings).toBeUndefined();
    } else {
      expect(mocks.rate).toHaveBeenCalledExactlyOnceWith({
        file_id: 42,
        rating_service_key: "favorite",
        rating: true,
      });
      expect(history[0].restore.ratings).toEqual([
        {
          serviceKey: "favorite",
          actionType: "setLike",
          previousValue,
        },
      ]);
    }
    expect(result.current.visibleFileIds[0]).toBe(43);
  },
);

test("Favourite does not delay advancement and Review owns restoration", async () => {
  configureFavourite({ favorite: false });
  const request = pendingRequest();
  mocks.rate.mockReturnValueOnce(request.promise);
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("up"));
  expect(result.current.visibleFileIds[0]).toBe(43);
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.ratings,
  ).toEqual([
    {
      serviceKey: "favorite",
      actionType: "setLike",
      previousValue: false,
    },
  ]);
  await act(() => request.resolve());
  await settleRatings();
  await act(() => result.current.performUndo());
  await settleRatings();
  expect(mocks.rate).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "favorite",
    rating: false,
  });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("best-effort Favourite does not fabricate a restore entry for unknown ratings", async () => {
  configureFavourite(undefined);
  mocks.hasMetadata = false;
  const { result } = setup();
  await act(() => result.current.handleInstantSwipe("up"));
  await settleRatings();
  expect(mocks.rate).toHaveBeenCalledWith({
    file_id: 42,
    rating_service_key: "favorite",
    rating: true,
  });
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.ratings,
  ).toBeUndefined();
  act(() => result.current.performUndo());
  expect(mocks.rate).toHaveBeenCalledTimes(1);
});

test("read-only Favourite configurations do not create mutations or restore entries", () => {
  configureFavourite({ favorite: false });
  mocks.readOnly.add("favorite");
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("up"));
  expect(mocks.rate).not.toHaveBeenCalled();
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.ratings,
  ).toBeUndefined();
});

test("Favourite failure reports the error without undoing Review advancement", async () => {
  configureFavourite({ favorite: false });
  const error = new Error("Like failed");
  mocks.rate.mockRejectedValueOnce(error);
  const { result } = setup();
  await act(() => result.current.handleInstantSwipe("up"));
  await settleRatings();
  expect(mocks.error).toHaveBeenCalledWith("Could not set file rating", {
    description: error.message,
  });
  expect(result.current.visibleFileIds[0]).toBe(43);
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
});

test.each([
  [
    {
      id: "dislike",
      actionType: "rating",
      type: "setLike",
      serviceKey: "favorite",
      value: false,
    },
    true,
    false,
  ],
  [
    {
      id: "clear",
      actionType: "rating",
      type: "setLike",
      serviceKey: "favorite",
      value: null,
    },
    true,
    null,
  ],
  [
    {
      id: "stars",
      actionType: "rating",
      type: "setNumerical",
      serviceKey: "stars",
      value: 4,
    },
    2,
    4,
  ],
  [
    {
      id: "clear-stars",
      actionType: "rating",
      type: "setNumerical",
      serviceKey: "stars",
      value: null,
    },
    4,
    null,
  ],
  [
    {
      id: "inc",
      actionType: "rating",
      type: "incDecDelta",
      serviceKey: "count",
      delta: 1,
    },
    3,
    4,
  ],
  [
    {
      id: "dec",
      actionType: "rating",
      type: "incDecDelta",
      serviceKey: "count",
      delta: -1,
    },
    3,
    2,
  ],
] satisfies Array<[ValidRatingSecondarySwipeAction, RatingValue, RatingValue]>)(
  "Review executes and restores %j through the same rating executor",
  async (action, previousValue, value) => {
    configureRating(action, { [action.serviceKey]: previousValue });
    const { result } = setup();
    await act(() => result.current.handleInstantSwipe("up"));
    await settleRatings();
    expect(mocks.rate).toHaveBeenCalledExactlyOnceWith({
      file_id: 42,
      rating_service_key: action.serviceKey,
      rating: value,
    });
    expect(
      renderHook(useReviewQueueHistory).result.current[0].restore.ratings,
    ).toEqual([
      { serviceKey: action.serviceKey, actionType: action.type, previousValue },
    ]);
    await act(() => result.current.performUndo());
    await settleRatings();
    expect(mocks.rate).toHaveBeenLastCalledWith({
      file_id: 42,
      rating_service_key: action.serviceKey,
      rating: previousValue,
    });
    expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
  },
);

test("unknown count adjustments advance without guessing or recording an inverse", () => {
  configureRating(
    {
      id: "inc",
      actionType: "rating",
      type: "incDecDelta",
      serviceKey: "count",
      delta: 1,
    },
    undefined,
  );
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("up"));
  expect(mocks.rate).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledWith(
    "Load the current rating before adjusting it.",
  );
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.ratings,
  ).toBeUndefined();
  expect(result.current.visibleFileIds[0]).toBe(43);
});

test("Undo does not reverse Archive or pop history while a rating restore is pending", async () => {
  configureFavourite({ favorite: false });
  act(() =>
    settings.setBinding("up", {
      fileAction: "archive",
      secondaryActions: [
        {
          id: "like",
          actionType: "rating",
          type: "setLike",
          serviceKey: "favorite",
          value: true,
        },
      ],
    }),
  );
  const request = pendingRequest();
  mocks.rate.mockReturnValueOnce(request.promise);
  const { result } = setup();
  await act(() => result.current.handleInstantSwipe("up"));
  act(() => expect(result.current.performUndo()).toBe(false));
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "A rating operation is already in progress for this file and service.",
  );
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
  await act(() => request.resolve());
  await settleRatings();
  await act(() => expect(result.current.performUndo()).toBe(true));
  await settleRatings();
  expect(mocks.unarchive).toHaveBeenCalledWith({ file_id: 42 });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test("Undo reports a refused rating preflight without calling execution just for feedback", async () => {
  const useActualRatingOperations = RatingOperations.useFileRatingOperations;
  const execute =
    vi.fn<ReturnType<typeof useActualRatingOperations>["execute"]>();
  const hookSpy = vi
    .spyOn(RatingOperations, "useFileRatingOperations")
    .mockImplementation(function useObservedRatingOperations(reader) {
      const operations = useActualRatingOperations(reader);
      execute.mockImplementation(operations.execute);
      return { ...operations, execute };
    });
  try {
    configureFavourite({ favorite: false });
    const { result, rerender } = setup();
    await act(() => result.current.handleInstantSwipe("up"));
    await settleRatings();
    execute.mockClear();
    mocks.error.mockClear();
    mocks.readOnly.add("favorite");
    rerender();

    act(() => expect(result.current.performUndo()).toBe(false));

    expect(execute).not.toHaveBeenCalled();
    expect(mocks.rate).toHaveBeenCalledTimes(1);
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "The selected rating service is read-only.",
    );
    expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);

    mocks.readOnly.clear();
    rerender();
    await act(() => expect(result.current.performUndo()).toBe(true));
    await settleRatings();
    expect(execute).toHaveBeenCalledExactlyOnceWith(
      { type: "set", serviceKey: "favorite", value: false },
      42,
    );
    expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
  } finally {
    hookSpy.mockRestore();
  }
});

test("Review batches changed tags, advances immediately, and restores them through shared execution", async () => {
  configureTags();
  const request = pendingRequest();
  mocks.tags.mockReturnValueOnce(request.promise);
  const { result } = setup();
  act(() => expect(result.current.handleInstantSwipe("up")).toBe(true));
  expect(result.current.visibleFileIds[0]).toBe(43);
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.tags,
  ).toEqual([
    { serviceKey: "local", tag: "reviewed", actionType: "add" },
    { serviceKey: "local", tag: "old", actionType: "remove" },
  ]);
  await waitFor(() => expect(mocks.tags).toHaveBeenCalledOnce());
  expect(mocks.tags).toHaveBeenLastCalledWith(
    {
      file_id: 42,
      changes: [
        {
          serviceKey: "local",
          tag: "reviewed",
          action: ContentUpdateAction.ADD,
        },
        { serviceKey: "local", tag: "old", action: ContentUpdateAction.DELETE },
      ],
    },
    expect.objectContaining({ mutationKey: ["updateFileTags"] }),
  );
  act(() => expect(result.current.performUndo()).toBe(false));
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "A tag operation is already in progress for this file, service, and tag.",
  );
  await act(() => request.resolve());
  await act(() => expect(result.current.performUndo()).toBe(true));
  await waitFor(() => expect(mocks.tags).toHaveBeenCalledTimes(2));
  expect(mocks.tags).toHaveBeenLastCalledWith(
    {
      file_id: 42,
      changes: [
        {
          serviceKey: "local",
          tag: "reviewed",
          action: ContentUpdateAction.DELETE,
        },
        { serviceKey: "local", tag: "old", action: ContentUpdateAction.ADD },
      ],
    },
    expect.objectContaining({ mutationKey: ["updateFileTags"] }),
  );
  expect(mocks.unarchive).toHaveBeenCalledWith({ file_id: 42 });
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(0);
});

test.each(["unknown tags", "missing metadata"] as const)(
  "Review sends explicit tags with %s but does not fabricate Undo entries",
  async (unknown) => {
    configureTags(false);
    if (unknown === "missing metadata") mocks.hasMetadata = false;
    const { result } = setup();
    await act(() => result.current.handleInstantSwipe("up"));
    await waitFor(() => expect(mocks.tags).toHaveBeenCalledOnce());
    expect(
      renderHook(useReviewQueueHistory).result.current[0].restore.tags,
    ).toBeUndefined();
    expect(result.current.visibleFileIds[0]).toBe(43);
    await act(() => result.current.performUndo());
    expect(mocks.tags).toHaveBeenCalledTimes(1);
  },
);

test("retained Review callbacks capture the current tag state, not the rendered snapshot", async () => {
  configureTags();
  const { result } = setup();
  const swipe = result.current.handleInstantSwipe;
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    tags: {
      local: {
        display_tags: {},
        storage_tags: { [TagStatus.CURRENT]: ["reviewed", "existing"] },
      },
    },
  });
  await act(() => swipe("up"));
  expect(mocks.tags).not.toHaveBeenCalled();
  expect(
    renderHook(useReviewQueueHistory).result.current[0].restore.tags,
  ).toBeUndefined();
});

test("lost tag permission prevents Undo before history or any file inverse is changed", async () => {
  configureTags();
  const { result, rerender } = setup();
  await act(() => result.current.handleInstantSwipe("up"));
  await waitFor(() =>
    expect(queryClient.isMutating({ mutationKey: ["updateFileTags"] })).toBe(0),
  );
  mocks.canTag = false;
  rerender();
  act(() => expect(result.current.performUndo()).toBe(false));
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(mocks.tags).toHaveBeenCalledTimes(1);
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "No permission to edit file tags.",
  );
});

test("tag failures report feedback without rolling back Review navigation", async () => {
  configureTags();
  mocks.tags.mockRejectedValueOnce(new Error("Tag update failed"));
  const { result } = setup();
  await act(() => result.current.handleInstantSwipe("up"));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not update file tags",
      { description: "Tag update failed" },
    ),
  );
  expect(result.current.visibleFileIds[0]).toBe(43);
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
});
