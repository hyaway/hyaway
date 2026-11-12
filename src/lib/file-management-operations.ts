// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileMetadata } from "@/integrations/hydrus-api/models";

export type FileManagementOperation =
  "archive" | "unarchive" | "trash" | "untrash";
export type FileManagementTarget = Pick<
  FileMetadata,
  "file_id" | "is_inbox" | "is_trashed" | "is_deleted"
>;

export function getFileManagementChange(
  operation: FileManagementOperation,
  target: Omit<FileManagementTarget, "file_id">,
): "changed" | "unchanged" | "unknown" {
  let current: boolean | undefined;
  let desired: boolean;
  switch (operation) {
    case "archive":
      current = target.is_inbox;
      desired = false;
      break;
    case "unarchive":
      current = target.is_inbox;
      desired = true;
      break;
    case "trash":
      current = target.is_trashed;
      desired = true;
      break;
    case "untrash":
      current = target.is_trashed;
      desired = false;
      break;
    default:
      operation satisfies never;
      throw new Error("Unhandled file-management operation.");
  }
  return current === undefined
    ? "unknown"
    : current === desired
      ? "unchanged"
      : "changed";
}
