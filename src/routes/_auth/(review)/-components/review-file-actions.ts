// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { getFileManagementChange } from "@/lib/file-management-operations";
import type { PreviousFileState } from "@/stores/review-queue-store";
import type { ReviewFileAction } from "@/stores/review-settings-store";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";

function assertNever(value: never): never {
  throw new Error(`Unhandled review file action or state: ${String(value)}`);
}

export function getReviewUndoFileOperation(
  fileAction: ReviewFileAction,
  fileState: PreviousFileState,
  fileActionDispatched?: boolean,
): FileManagementOperation | undefined {
  let inverse: FileManagementOperation;
  switch (fileAction) {
    case "skip":
    case "undo":
      return undefined;
    case "archive":
      inverse = "unarchive";
      break;
    case "trash":
      inverse = "untrash";
      break;
    default:
      return assertNever(fileAction);
  }
  if (fileActionDispatched === false) return undefined;

  // History without a dispatch marker requires inferring change from its coarse state.
  if (fileActionDispatched === undefined) {
    let previousState: Omit<FileManagementTarget, "file_id">;
    switch (fileState) {
      case "inbox":
        previousState = { is_inbox: true, is_trashed: false };
        break;
      case "archived":
        previousState = { is_inbox: false, is_trashed: false };
        break;
      case "trashed":
        previousState = { is_trashed: true };
        break;
      case null:
        previousState = {};
        break;
      default:
        return assertNever(fileState);
    }
    if (getFileManagementChange(fileAction, previousState) === "unchanged") {
      return undefined;
    }
  }

  return inverse;
}

export function shouldHideFromViewAfterReviewAction(
  fileAction: ReviewFileAction,
  options: {
    hideFilteredFiles: boolean;
    hideFilteredFilesEvenWhenSkipped: boolean;
  },
) {
  if (!options.hideFilteredFiles) return false;

  switch (fileAction) {
    case "archive":
    case "trash":
      return true;
    case "skip":
      return options.hideFilteredFilesEvenWhenSkipped;
    case "undo":
      return false;
    default:
      return assertNever(fileAction);
  }
}
