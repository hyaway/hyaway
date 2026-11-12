// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test, vi } from "vitest";
import {
  executeSecondaryTagActions,
  getReviewUndoTagUpdates,
} from "./review-tag-actions";
import type {
  FileMetadata,
  UpdateFileTagsOptions,
} from "@/integrations/hydrus-api/models";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";
import {
  ContentUpdateAction,
  TagStatus,
} from "@/integrations/hydrus-api/models";

const actions: Array<ValidSecondarySwipeAction> = [
  {
    id: "add",
    actionType: "tag",
    type: "add",
    serviceKey: "local",
    tag: "reviewed",
  },
  {
    id: "remove",
    actionType: "tag",
    type: "remove",
    serviceKey: "local",
    tag: "old",
  },
];
test("sends one batch and captures only changes with known prior membership", () => {
  const mutate = vi.fn<(options: UpdateFileTagsOptions) => void>();
  const metadata = {
    tags: {
      local: {
        display_tags: {},
        storage_tags: { [TagStatus.CURRENT]: ["old"] },
      },
    },
  } satisfies Pick<FileMetadata, "tags">;
  const restore = executeSecondaryTagActions(
    actions,
    42,
    metadata,
    new Set(["local"]),
    true,
    mutate,
  );
  expect(restore).toEqual([
    { serviceKey: "local", tag: "reviewed", actionType: "add" },
    { serviceKey: "local", tag: "old", actionType: "remove" },
  ]);
  expect(mutate).toHaveBeenCalledOnce();
  expect(getReviewUndoTagUpdates(restore)).toEqual([
    {
      serviceKey: "local",
      tag: "reviewed",
      action: ContentUpdateAction.DELETE,
    },
    { serviceKey: "local", tag: "old", action: ContentUpdateAction.ADD },
  ]);
});
test("unknown prior mappings allow explicit changes but create no fabricated Undo", () => {
  const mutate = vi.fn<(options: UpdateFileTagsOptions) => void>();
  expect(
    executeSecondaryTagActions(
      actions,
      42,
      undefined,
      new Set(["local"]),
      true,
      mutate,
    ),
  ).toEqual([]);
  expect(mutate).toHaveBeenCalledOnce();
});
test("uneditable tag bindings do not dispatch", () => {
  const mutate = vi.fn<(options: UpdateFileTagsOptions) => void>();
  expect(
    executeSecondaryTagActions(
      actions,
      42,
      undefined,
      new Set(["local"]),
      false,
      mutate,
    ),
  ).toEqual([]);
  expect(mutate).not.toHaveBeenCalled();
});
