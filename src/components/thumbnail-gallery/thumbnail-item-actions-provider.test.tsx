// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ThumbnailItemActionsProvider } from "./thumbnail-item-actions-provider";
import { useOptionalThumbnailItemActions } from "./thumbnail-item-actions-context";

const mocks = vi.hoisted(() => ({ bindings: vi.fn(), actions: vi.fn() }));
vi.mock("./thumbnail-gallery-context", () => ({
  useThumbnailGalleryItemContext: () => ({ reviewSource: undefined }),
}));
vi.mock("@/hooks/use-file-actions", () => ({
  useBoundFileManagementActions: () => ({}),
  useFileOpeningActions: () => [],
  useFilePageActions: () => [],
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailActionBindings: () => mocks.bindings(),
}));
vi.mock("./use-thumbnail-item-actions", () => ({
  useThumbnailItemActions: (...args: Array<unknown>) => mocks.actions(...args),
  useThumbnailStatisticsActions: () => ({}),
  useThumbnailReviewActions: () => ({}),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const item = {
  file_id: 42,
  mime: "image/png",
  ext: "png",
  filetype_human: "PNG",
};

test.each(["none", "open", "contextMenu", "ratings"])(
  "does not mount command subscriptions for %s alone",
  (type) => {
    mocks.bindings.mockReturnValue([
      { id: "primary", trigger: "primary", action: { type } },
    ]);
    render(
      <ThumbnailItemActionsProvider item={item}>
        <span>Thumbnail</span>
      </ThumbnailItemActionsProvider>,
    );
    expect(screen.getByText("Thumbnail")).toBeTruthy();
    expect(mocks.actions).not.toHaveBeenCalled();
  },
);

function Consumer() {
  const actions = useOptionalThumbnailItemActions();
  return <span>{actions?.getCommand("archive").label}</span>;
}

test.each([
  "openInNewTab",
  "download",
  "openOriginal",
  "openThumbnail",
  "archive",
  "unarchive",
  "trash",
  "undelete",
  "scratchpad",
  "newReview",
  "addToReview",
  "hideFromView",
  "clearViews",
  "clearViewtime",
])("provides one shared command runtime for the %s binding", (type) => {
  mocks.bindings.mockReturnValue([
    { id: "primary", trigger: "primary", action: { type: "ratings" } },
    { id: "button", trigger: "button", action: { type } },
  ]);
  mocks.actions.mockReturnValue({
    getCommand: () => ({ label: "Archive" }),
  });
  render(
    <ThumbnailItemActionsProvider item={item} hideReviewActions>
      <Consumer />
      <Consumer />
    </ThumbnailItemActionsProvider>,
  );
  expect(screen.getAllByText("Archive")).toHaveLength(2);
  expect(mocks.actions).toHaveBeenCalledExactlyOnceWith(item);
});
