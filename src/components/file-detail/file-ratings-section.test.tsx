// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FileRatingsSection } from "./file-ratings-section";
import type { RatingExecutor } from "@/lib/file-rating-operations";
import type {
  FileMetadata,
  RatingServiceInfo,
} from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  execute: vi.fn<RatingExecutor>(),
  pending: vi.fn<(serviceKey: string, fileId: number) => boolean>(),
  mount: vi.fn(),
  error: vi.fn(),
  canEdit: true,
  services: new Array<[string, RatingServiceInfo]>(),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/hooks/use-file-rating-actions", () => ({
  useFileRatingActions: () => {
    mocks.mount();
    return { setRating: mocks.execute, isPending: mocks.pending };
  },
}));
vi.mock("@/integrations/hydrus-api/queries/use-rating-services", () => ({
  useRatingServices: () => ({
    ratingServices: mocks.services,
    isLoading: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => mocks.canEdit }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => new Set(),
}));
vi.mock("@/hooks/use-ratings-to-show", () => ({ useRatingsToShow: () => [] }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/components/ratings/use-shape-icons", () => ({
  useShapeIcons: () => ({ filled: () => <svg />, outline: () => <svg /> }),
}));
vi.mock("@/components/ratings/rating-controls", () => ({
  LikeDislikeControl: ({
    onChange,
    disabled,
  }: {
    onChange: (value: boolean | null) => void;
    disabled: boolean;
  }) => (
    <>
      <button disabled={disabled} onClick={() => onChange(true)}>
        Like
      </button>
      <button disabled={disabled} onClick={() => onChange(false)}>
        Dislike
      </button>
      <button disabled={disabled} onClick={() => onChange(null)}>
        Clear like
      </button>
    </>
  ),
  NumericalRatingControl: ({
    onChange,
    disabled,
  }: {
    onChange: (value: number | null) => void;
    disabled: boolean;
  }) => (
    <>
      <button disabled={disabled} onClick={() => onChange(4)}>
        Set stars
      </button>
      <button disabled={disabled} onClick={() => onChange(null)}>
        Clear stars
      </button>
    </>
  ),
  IncDecRatingControl: ({
    onAdjust,
    disabled,
  }: {
    onAdjust: (delta: 1 | -1) => void;
    disabled: boolean;
  }) => (
    <>
      <button disabled={disabled} onClick={() => onAdjust(1)}>
        Increase
      </button>
      <button disabled={disabled} onClick={() => onAdjust(-1)}>
        Decrease
      </button>
    </>
  ),
}));
const metadata = {
  file_id: 42,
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
  ratings: { favorite: false, stars: 2, count: 3 },
} satisfies FileMetadata;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canEdit = true;
  mocks.pending.mockReturnValue(false);
  mocks.execute.mockReturnValue(undefined);
  mocks.services = [
    [
      "favorite",
      {
        name: "Favourites",
        type_pretty: "like",
        type: ServiceType.RATING_LIKE,
        star_shape: "heart",
      },
    ],
    [
      "stars",
      {
        name: "Stars",
        type_pretty: "numerical",
        type: ServiceType.RATING_NUMERICAL,
        star_shape: "fat star",
        min_stars: 0,
        max_stars: 5,
      },
    ],
    [
      "count",
      {
        name: "Count",
        type_pretty: "inc/dec",
        type: ServiceType.RATING_INC_DEC,
        star_shape: "incDecServiceIcon",
      },
    ],
  ];
});
afterEach(cleanup);

test.each([
  ["Like", { type: "set", serviceKey: "favorite", value: true }],
  ["Dislike", { type: "set", serviceKey: "favorite", value: false }],
  ["Clear like", { type: "set", serviceKey: "favorite", value: null }],
  ["Set stars", { type: "set", serviceKey: "stars", value: 4 }],
  ["Clear stars", { type: "set", serviceKey: "stars", value: null }],
  ["Increase", { type: "adjust", serviceKey: "count", delta: 1 }],
  ["Decrease", { type: "adjust", serviceKey: "count", delta: -1 }],
])(
  "%s sends intent and file identity to the shared operation",
  (label, operation) => {
    render(<FileRatingsSection data={metadata} />);
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(mocks.execute).toHaveBeenCalledExactlyOnceWith(
      operation,
      metadata.file_id,
    );
    expect(mocks.mount).toHaveBeenCalledTimes(1);
  },
);

test("pending state disables only the affected service", () => {
  mocks.pending.mockImplementation((key) => key === "stars");
  render(<FileRatingsSection data={metadata} />);
  expect(
    screen.getByRole("button", { name: "Set stars" }).hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen.getByRole("button", { name: "Like" }).hasAttribute("disabled"),
  ).toBe(false);
});

test("missing edit permission keeps rating controls disabled", () => {
  mocks.canEdit = false;
  render(<FileRatingsSection data={metadata} />);
  fireEvent.click(screen.getByRole("button", { name: "Like" }));
  expect(mocks.execute).not.toHaveBeenCalled();
});
