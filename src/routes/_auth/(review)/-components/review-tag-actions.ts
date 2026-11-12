// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { TagRestoreEntry } from "@/stores/review-queue-store";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";
import type {
  FileTagBatchExecutor,
  FileTagOperation,
} from "@/lib/file-tag-operations";

export function getReviewUndoTagOperations(
  entries: ReadonlyArray<TagRestoreEntry>,
): Array<FileTagOperation> {
  return entries.map((entry) => {
    switch (entry.actionType) {
      case "add":
        return { type: "remove", serviceKey: entry.serviceKey, tag: entry.tag };
      case "remove":
        return { type: "add", serviceKey: entry.serviceKey, tag: entry.tag };
      default:
        entry.actionType satisfies never;
        throw new Error("Unhandled Review tag action.");
    }
  });
}

export function executeSecondaryTagActions(
  secondaryActions: Array<ValidSecondarySwipeAction>,
  fileId: number,
  execute: FileTagBatchExecutor,
): Array<TagRestoreEntry> {
  const operations: Array<FileTagOperation> = secondaryActions.flatMap(
    (action) =>
      action.actionType === "tag"
        ? [
            {
              type: action.type,
              serviceKey: action.serviceKey,
              tag: action.tag,
            },
          ]
        : [],
  );
  if (operations.length === 0) return [];
  const result = execute(operations, fileId);
  switch (result.status) {
    case "unchanged":
    case "unavailable":
      return [];
    case "dispatched":
      return result.changes.flatMap(({ operation, previousHasTag }) =>
        previousHasTag === undefined
          ? []
          : [
              {
                serviceKey: operation.serviceKey,
                tag: operation.tag,
                actionType: operation.type,
              },
            ],
      );
    default:
      result satisfies never;
      throw new Error("Unhandled tag execution result.");
  }
}
