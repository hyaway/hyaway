// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileOperationAvailability } from "@/lib/file-operation-results";

export type FileManagementOperation =
  "archive" | "unarchive" | "trash" | "untrash";

export type FileManagementTarget = Pick<FileMetadata, "file_id"> &
  Partial<Pick<FileMetadata, "is_inbox" | "is_trashed" | "is_deleted">>;

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "permissions-loading": "Checking file-management permission.",
  "missing-permission": "No permission to archive or trash files.",
  "permanently-deleted": "This file is permanently deleted.",
  pending: "A file-management operation is already in progress for this file.",
} as const;

export type FileManagementUnavailableReason = keyof typeof UNAVAILABLE_MESSAGES;
export type FileManagementAvailability =
  FileOperationAvailability<FileManagementUnavailableReason>;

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
      throw new Error(
        `Unhandled file-management operation: ${String(operation)}`,
      );
  }
  if (current === undefined) return "unknown";

  return current === desired ? "unchanged" : "changed";
}

export function resolveFileManagementOperation(
  operation: FileManagementOperation,
  target: FileManagementTarget,
  capabilities: {
    canManageFiles: boolean | undefined;
    isPending: boolean;
  },
): FileManagementAvailability {
  const unavailable = (
    reason: keyof typeof UNAVAILABLE_MESSAGES,
  ): FileManagementAvailability => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
  });

  if (!Number.isSafeInteger(target.file_id) || target.file_id <= 0) {
    return unavailable("invalid-file");
  }
  if (capabilities.canManageFiles === undefined) {
    return unavailable("permissions-loading");
  }
  if (!capabilities.canManageFiles) {
    return unavailable("missing-permission");
  }
  if (target.is_deleted && target.is_trashed === false) {
    return unavailable("permanently-deleted");
  }
  if (capabilities.isPending) return unavailable("pending");
  const change = getFileManagementChange(operation, target);
  switch (change) {
    case "unchanged":
      return { status: "unchanged" };
    case "changed":
      return { status: "ready" };
    case "unknown":
      // These explicit setters can run best-effort without a known prior state.
      return { status: "ready" };
    default:
      change satisfies never;
      throw new Error(`Unhandled file-management change: ${String(change)}`);
  }
}
