// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ServiceType } from "@/integrations/hydrus-api/models";
import { ReviewRatingButton } from "./review-rating-picker";
import type { MouseEventHandler, ReactNode } from "react";
import type {
  RatingExecutor,
  RatingTarget,
} from "@/lib/file-rating-operations";
import type { RatingServiceInfo } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => {
  const metadata: RatingTarget = { file_id: 42, ratings: {} };
  return {
    metadata,
    services: new Array<[string, RatingServiceInfo]>(),
    execute: vi.fn<RatingExecutor>(),
    mount: vi.fn(),
    error: vi.fn(),
  };
});
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/hooks/use-file-rating-actions", () => ({
  useFileRatingActions: () => {
    mocks.mount();
    return { setRating: mocks.execute, isPending: () => false };
  },
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useReviewRatingServices: () => ({
    ratingServices: mocks.services,
    isLoading: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true, isFetched: true }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata: () => ({ data: mocks.metadata }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueCurrentFileId: () => 42,
}));
vi.mock("@/components/ratings/use-shape-icons", () => ({
  useShapeIcons: () => ({ filled: () => <svg />, outline: () => <svg /> }),
}));
vi.mock("@/components/ui-primitives/bottom-nav-button", () => ({
  BottomNavButton: ({
    label,
    onClick,
    onContextMenu,
    disabled,
  }: {
    label: string;
    onClick?: () => void;
    onContextMenu?: MouseEventHandler<HTMLButtonElement>;
    disabled?: boolean;
  }) => (
    <button onClick={onClick} onContextMenu={onContextMenu} disabled={disabled}>
      {label}
    </button>
  ),
}));
vi.mock("@/components/ui-primitives/popover", () => ({
  Popover: ({ children }: { children: ReactNode }) => <>{children}</>,
  PopoverTrigger: ({ render: child }: { render: ReactNode }) => <>{child}</>,
  PopoverContent: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/ui-primitives/scroll-area", () => ({
  ScrollArea: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ratings/rating-controls", () => ({
  LikeDislikeControl: ({
    onChange,
  }: {
    onChange: (value: boolean | null) => void;
  }) => <button onClick={() => onChange(false)}>Set dislike</button>,
  NumericalRatingControl: ({
    onChange,
  }: {
    onChange: (value: number | null) => void;
  }) => (
    <>
      <button onClick={() => onChange(4)}>Set stars</button>
      <button onClick={() => onChange(null)}>Clear stars</button>
    </>
  ),
  IncDecRatingControl: ({
    onAdjust,
  }: {
    onAdjust: (delta: 1 | -1) => void;
  }) => <button onClick={() => onAdjust(1)}>Increase</button>,
}));
const services = {
  favorite: {
    name: "Favourites",
    type_pretty: "like",
    type: ServiceType.RATING_LIKE,
    star_shape: "heart",
  },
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
beforeEach(() => {
  vi.resetAllMocks();
  mocks.execute.mockReturnValue(undefined);
  mocks.metadata = {
    file_id: 42,
    ratings: { favorite: true, stars: 2, count: 3 },
  };
  mocks.services = [["favorite", services.favorite]];
});
afterEach(cleanup);

test.each([
  [true, "click", null],
  [false, "click", null],
  [null, "click", true],
  [true, "context", false],
  [false, "context", null],
  [null, "context", false],
] as const)(
  "preserves the single-service Like gesture from %s",
  (current, gesture, value) => {
    mocks.metadata = { file_id: 42, ratings: { favorite: current } };
    render(<ReviewRatingButton />);
    const button = screen.getByRole("button", { name: "Favourites" });
    if (gesture === "click") fireEvent.click(button);
    else fireEvent.contextMenu(button);
    expect(mocks.execute).toHaveBeenCalledExactlyOnceWith(
      { type: "set", serviceKey: "favorite", value },
      mocks.metadata.file_id,
    );
  },
);

test("count primary/secondary gestures send relative intent rather than guessed absolute values", () => {
  mocks.services = [["count", services.count]];
  mocks.metadata = { file_id: 42 };
  render(<ReviewRatingButton />);
  const button = screen.getByRole("button", { name: "Count" });
  fireEvent.click(button);
  fireEvent.contextMenu(button);
  expect(mocks.execute).toHaveBeenNthCalledWith(
    1,
    { type: "adjust", serviceKey: "count", delta: 1 },
    mocks.metadata.file_id,
  );
  expect(mocks.execute).toHaveBeenNthCalledWith(
    2,
    { type: "adjust", serviceKey: "count", delta: -1 },
    mocks.metadata.file_id,
  );
});

test("single numerical controls send explicit sets and clears", () => {
  mocks.services = [["stars", services.stars]];
  render(<ReviewRatingButton />);
  fireEvent.click(screen.getByRole("button", { name: "Set stars" }));
  fireEvent.click(screen.getByRole("button", { name: "Clear stars" }));
  expect(mocks.execute).toHaveBeenNthCalledWith(
    1,
    { type: "set", serviceKey: "stars", value: 4 },
    mocks.metadata.file_id,
  );
  expect(mocks.execute).toHaveBeenNthCalledWith(
    2,
    { type: "set", serviceKey: "stars", value: null },
    mocks.metadata.file_id,
  );
});

test("multi-service controls share one executor and preserve per-service requests", () => {
  mocks.services = Object.entries(services);
  render(<ReviewRatingButton />);
  fireEvent.click(screen.getByRole("button", { name: "Set dislike" }));
  fireEvent.click(screen.getByRole("button", { name: "Set stars" }));
  fireEvent.click(screen.getByRole("button", { name: "Increase" }));
  expect(mocks.execute.mock.calls.map(([operation]) => operation)).toEqual([
    { type: "set", serviceKey: "favorite", value: false },
    { type: "set", serviceKey: "stars", value: 4 },
    { type: "adjust", serviceKey: "count", delta: 1 },
  ]);
  expect(mocks.mount).toHaveBeenCalledTimes(1);
});
