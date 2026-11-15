// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useReviewQueueNavigation } from "./use-review-queue-navigation";
import { useReviewActions } from "./use-review-actions";

const mocks = vi.hoisted(() => ({
  setQueue: vi.fn(),
  addToQueue: vi.fn(),
  navigate: vi.fn(),
  warning: vi.fn(),
  remaining: 0,
}));
const source = { type: "searchPage", entryKey: "gallery" } as const;

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueActions: () => ({
    setQueue: mocks.setQueue,
    addToQueue: mocks.addToQueue,
  }),
  useReviewQueueRemaining: () => mocks.remaining,
}));
vi.mock("@/components/thumbnail-gallery/thumbnail-gallery-context", () => ({
  useThumbnailGalleryContext: () => ({
    state: { view: { reviewFileIds: [9, 3, 7] } },
    meta: { reviewSource: source },
  }),
}));
vi.mock("sonner", () => ({ toast: { warning: mocks.warning } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  mocks.remaining = 0;
});

test("starts a review with the caller's ordered target and source before navigating", () => {
  const { result } = renderHook(useReviewQueueNavigation);
  act(() => result.current.startReview([3, 7], source));
  expect(mocks.setQueue).toHaveBeenCalledExactlyOnceWith([3, 7], source);
  expect(mocks.addToQueue).not.toHaveBeenCalled();
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith({ to: "/review" });
  expect(mocks.setQueue.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.navigate.mock.invocationCallOrder[0],
  );
});

test("appends the explicit target without replacing the queue", () => {
  const { result } = renderHook(useReviewQueueNavigation);
  act(() => result.current.addToReview([7, 3], source));
  expect(mocks.addToQueue).toHaveBeenCalledExactlyOnceWith([7, 3], source);
  expect(mocks.setQueue).not.toHaveBeenCalled();
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith({ to: "/review" });
});

test.each([
  ["startReview", "There are no files to review."],
  ["addToReview", "There are no files to add to review."],
] as const)(
  "reports an empty %s target without changing or opening Review",
  (method, message) => {
    const { result } = renderHook(useReviewQueueNavigation);
    act(() => result.current[method]([], source));
    expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(message);
    expect(mocks.setQueue).not.toHaveBeenCalled();
    expect(mocks.addToQueue).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  },
);

test("the gallery footer sends the whole ordered gallery to the shared navigation hook", () => {
  const { result } = renderHook(useReviewActions);
  expect(result.current.map((action) => action.label)).toEqual(["Review"]);
  act(() => result.current[0].onClick());
  expect(mocks.setQueue).toHaveBeenCalledExactlyOnceWith([9, 3, 7], source);
  expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith({ to: "/review" });
});

test("the gallery footer keeps separate replace and append choices for an existing queue", () => {
  mocks.remaining = 2;
  const { result } = renderHook(useReviewActions);
  expect(result.current.map((action) => action.label)).toEqual([
    "New review",
    "Add to review",
  ]);
  act(() => result.current[1].onClick());
  expect(mocks.addToQueue).toHaveBeenCalledExactlyOnceWith([9, 3, 7], source);
  expect(mocks.setQueue).not.toHaveBeenCalled();
});
