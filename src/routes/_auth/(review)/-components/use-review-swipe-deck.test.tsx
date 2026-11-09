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
  useGetSingleFileMetadata: () => ({ data: { is_inbox: true } }),
  useArchiveFilesMutation: () => ({ mutate: mocks.archive }),
  useDeleteFilesMutation: () => ({ mutate: mocks.trash }),
  useUnarchiveFilesMutation: () => ({ mutate: mocks.unarchive }),
  useUndeleteFilesMutation: () => ({ mutate: mocks.undelete }),
}));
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

test("a stale card callback cannot make a second decision on an already-advanced file", () => {
  const { result } = setup();
  const callbacks = result.current;
  act(() => {
    callbacks.handleInstantSwipe("left");
    callbacks.handleGestureSwipe("right");
  });
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  expect(mocks.trash).not.toHaveBeenCalled();
  expect(renderHook(useReviewQueueHistory).result.current).toHaveLength(1);
});

test("active Review Undo still works before completion", () => {
  const { result } = setup();
  act(() => result.current.handleInstantSwipe("left"));
  act(() => result.current.performUndo());
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  expect(mocks.unarchive).toHaveBeenCalledTimes(1);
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
