// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type {
  FileOperationAvailability,
  FileOperationExecution,
} from "./file-operation-results";

export type FileNoteOperation =
  | { type: "save"; name: string; content: string; previousName?: string }
  | { type: "delete"; name: string };
export type FileNoteTarget = Pick<FileMetadata, "file_id" | "notes">;

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "permissions-loading": "Checking note-editing permission.",
  "missing-permission": "No permission to edit file notes.",
  "name-required": "Note name is required.",
  "content-required": "Note content is required.",
  "name-conflict": "A note with this name already exists.",
  "metadata-required":
    "Load the file metadata before adding or renaming a note.",
  "note-missing": "The note being edited no longer exists.",
  pending:
    "A note operation is already in progress for this file and note name.",
} as const;
export type FileNoteUnavailableReason = keyof typeof UNAVAILABLE_MESSAGES;
type Unavailable = Extract<
  FileOperationAvailability<FileNoteUnavailableReason>,
  { status: "unavailable" }
> & {
  field?: "name" | "content";
};
export type FileNoteAvailability =
  | Unavailable
  | { status: "unchanged" }
  | { status: "ready"; operation: FileNoteOperation };
export type FileNoteExecution =
  | Unavailable
  | Exclude<
      FileOperationExecution<FileNoteUnavailableReason>,
      { status: "unavailable" }
    >;

export function getFileNoteOperationNames(
  operation: FileNoteOperation,
): ReadonlyArray<string> {
  switch (operation.type) {
    case "save":
      return operation.previousName === undefined
        ? [operation.name.trim()]
        : [operation.previousName, operation.name.trim()];
    case "delete":
      return [operation.name];
    default:
      operation satisfies never;
      throw new Error("Unhandled file note operation.");
  }
}

export function resolveFileNoteOperation(
  operation: FileNoteOperation,
  fileId: number,
  metadata: FileNoteTarget | undefined,
  capabilities: { canEditNotes: boolean | undefined; isPending: boolean },
): FileNoteAvailability {
  const unavailable = (
    reason: FileNoteUnavailableReason,
    field?: "name" | "content",
  ): Unavailable => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
    field,
  });
  if (!Number.isSafeInteger(fileId) || fileId <= 0)
    return unavailable("invalid-file");
  if (capabilities.canEditNotes === undefined)
    return unavailable("permissions-loading");
  if (!capabilities.canEditNotes) return unavailable("missing-permission");
  if (capabilities.isPending) return unavailable("pending");
  switch (operation.type) {
    case "save": {
      const name = operation.name.trim();
      if (!name) return unavailable("name-required", "name");
      if (!operation.content.trim())
        return unavailable("content-required", "content");
      if (
        metadata === undefined &&
        (operation.previousName === undefined ||
          operation.previousName !== name)
      )
        return unavailable("metadata-required");
      const notes = metadata?.notes;
      if (
        operation.previousName !== name &&
        notes &&
        Object.hasOwn(notes, name)
      ) {
        return unavailable("name-conflict", "name");
      }
      if (
        operation.previousName !== undefined &&
        metadata !== undefined &&
        (notes === undefined || !Object.hasOwn(notes, operation.previousName))
      )
        return unavailable("note-missing");
      if (
        operation.previousName === name &&
        notes !== undefined &&
        Object.hasOwn(notes, name) &&
        notes[name] === operation.content
      )
        return { status: "unchanged" };
      return { status: "ready", operation: { ...operation, name } };
    }
    case "delete":
      if (!operation.name.trim()) return unavailable("name-required", "name");
      if (
        metadata !== undefined &&
        (metadata.notes === undefined ||
          !Object.hasOwn(metadata.notes, operation.name))
      )
        return { status: "unchanged" };
      return { status: "ready", operation };
    default:
      operation satisfies never;
      throw new Error("Unhandled file note operation.");
  }
}
