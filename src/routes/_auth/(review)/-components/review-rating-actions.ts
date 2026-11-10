// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { RatingRestoreEntry } from "@/stores/review-queue-store";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";
import type { RatingValue } from "@/integrations/hydrus-api/models";
import type {
  RatingExecutor,
  RatingOperation,
} from "@/lib/file-rating-operations";

export function executeSecondaryRatingActions(
  secondaryActions: Array<ValidSecondarySwipeAction>,
  fileId: number,
  ratings: Record<string, RatingValue> | undefined,
  execute: RatingExecutor,
): Array<RatingRestoreEntry> {
  const restoreEntries: Array<RatingRestoreEntry> = [];
  for (const action of secondaryActions) {
    if (action.actionType !== "rating") continue;
    let operation: RatingOperation;
    switch (action.type) {
      case "setLike":
      case "setNumerical":
        operation = {
          type: "set",
          serviceKey: action.serviceKey,
          value: action.value,
        };
        break;
      case "incDecDelta":
        operation = {
          type: "adjust",
          serviceKey: action.serviceKey,
          delta: action.delta,
        };
        break;
      default:
        action satisfies never;
        throw new Error("Unhandled secondary rating action.");
    }
    const result = execute(operation, { file_id: fileId, ratings });
    switch (result.status) {
      case "dispatched":
        if (result.previousValue !== undefined) {
          restoreEntries.push({
            serviceKey: action.serviceKey,
            actionType: action.type,
            previousValue: result.previousValue,
          });
        }
        break;
      case "unchanged":
      case "unavailable":
        break;
      default:
        result satisfies never;
        throw new Error("Unhandled rating execution result.");
    }
  }
  return restoreEntries;
}
