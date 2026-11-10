// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useReviewBindings, useReviewSwipeDeck } from "./review-swipe-deck";
import type { ReactNode } from "react";
import {
  useReviewQueueActions,
  useReviewQueueHistory,
} from "@/stores/review-queue-store";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  trash: vi.fn(),
  unarchive: vi.fn(),
  undelete: vi.fn(),
  rate: vi.fn(),
  tags: vi.fn(),
  keyboard: vi.fn(),
  ratingServices: [],
  tagServices: [],
  ratingsByKey: new Map(),
  tagsByKey: new Map(),
  readOnly: new Set<string>(),
  canManage: true,
  hasMetadata: true,
  metadata: { is_inbox: true, is_trashed: false, is_deleted: false },
  error: vi.fn(),
}));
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
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: (fileId: number) => ({
    data: mocks.hasMetadata
      ? { file_id: fileId, ...mocks.metadata }
      : undefined,
  }),
  useArchiveFilesMutation: () => ({ mutateAsync: mocks.archive }),
  useDeleteFilesMutation: () => ({ mutateAsync: mocks.trash }),
  useUnarchiveFilesMutation: () => ({ mutateAsync: mocks.unarchive }),
  useUndeleteFilesMutation: () => ({ mutateAsync: mocks.undelete }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    isFetched: true,
    hasPermission: () => mocks.canManage,
  }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({
    hideFilteredFiles: false,
    hideFilteredFilesEvenWhenSkipped: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/ratings", () => ({
  useCanEditFileRatings: () => true,
  useSetRatingMutation: () => ({ mutate: mocks.rate }),
}));
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useCanEditFileTags: () => true,
  useUpdateFileTagsMutation: () => ({ mutate: mocks.tags }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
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
  ]) {
    mutation.mockReset().mockResolvedValue(undefined);
  }
  mocks.canManage = true;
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
