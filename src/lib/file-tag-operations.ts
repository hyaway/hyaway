// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type {
  FileMetadata,
  ServiceInfo,
} from "@/integrations/hydrus-api/models";
import type {
  FileOperationAvailability,
  FileOperationDispatch,
} from "./file-operation-results";
import {
  ContentUpdateAction,
  ServiceType,
  TagStatus,
} from "@/integrations/hydrus-api/models";

export type FileTagOperation = {
  type: "add" | "remove";
  serviceKey: string;
  tag: string;
};
export type FileTagTarget = Pick<FileMetadata, "file_id"> & {
  tags?: Readonly<Partial<NonNullable<FileMetadata["tags"]>>>;
};
export type FileTagServices =
  | { status: "pending" | "error" }
  | {
      status: "success";
      byKey: Readonly<Partial<Record<string, ServiceInfo>>>;
    };

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "service-required": "Choose a tag service.",
  "invalid-tag": "A nonempty tag is required.",
  "permissions-loading": "Checking tag-editing permission.",
  "missing-permission": "No permission to edit file tags.",
  "services-loading": "Loading tag services.",
  "services-failed": "Tag services could not be loaded.",
  "service-missing": "The selected tag service no longer exists.",
  "unsupported-service": "Only local tag services support these tag edits.",
  pending:
    "A tag operation is already in progress for this file, service, and tag.",
} as const;
export type FileTagUnavailableReason =
  keyof typeof UNAVAILABLE_MESSAGES | "duplicate-tag";
type NotReady = Exclude<
  FileOperationAvailability<FileTagUnavailableReason>,
  { status: "ready" }
>;
export type FileTagAvailability =
  | NotReady
  | {
      status: "ready";
      action: ContentUpdateAction;
      previousHasTag: boolean | undefined;
    };
export type FileTagChange = {
  operation: FileTagOperation;
  previousHasTag: boolean | undefined;
};
export type FileTagExecution =
  NotReady | (FileOperationDispatch & { changes: Array<FileTagChange> });
export type FileTagBatchExecutor = (
  operations: ReadonlyArray<FileTagOperation>,
  fileId: number,
) => FileTagExecution;

export function getFileTagContentAction(
  operationType: FileTagOperation["type"],
) {
  switch (operationType) {
    case "add":
      return ContentUpdateAction.ADD;
    case "remove":
      return ContentUpdateAction.DELETE;
    default:
      operationType satisfies never;
      throw new Error("Unhandled file tag operation.");
  }
}

export function resolveFileTagOperation(
  operation: FileTagOperation,
  target: FileTagTarget,
  capabilities: {
    canEditTags: boolean | undefined;
    services: FileTagServices;
    isPending: boolean;
  },
): FileTagAvailability {
  const unavailable = (
    reason: keyof typeof UNAVAILABLE_MESSAGES,
  ): NotReady => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
  });
  const action = getFileTagContentAction(operation.type);
  if (!Number.isSafeInteger(target.file_id) || target.file_id <= 0)
    return unavailable("invalid-file");
  if (!operation.serviceKey.trim()) return unavailable("service-required");
  if (!operation.tag.trim()) return unavailable("invalid-tag");
  if (capabilities.canEditTags === undefined)
    return unavailable("permissions-loading");
  if (!capabilities.canEditTags) return unavailable("missing-permission");
  switch (capabilities.services.status) {
    case "pending":
      return unavailable("services-loading");
    case "error":
      return unavailable("services-failed");
    case "success":
      break;
    default:
      capabilities.services satisfies never;
      throw new Error("Unhandled tag services state.");
  }
  const service = capabilities.services.byKey[operation.serviceKey];
  if (!service) return unavailable("service-missing");
  if (service.type !== ServiceType.LOCAL_TAG_DOMAIN)
    return unavailable("unsupported-service");
  if (capabilities.isPending) return unavailable("pending");
  const previousHasTag =
    target.tags === undefined
      ? undefined
      : (
          target.tags[operation.serviceKey]?.storage_tags[TagStatus.CURRENT] ??
          []
        ).includes(operation.tag);
  const desired = action === ContentUpdateAction.ADD;
  if (previousHasTag === desired) return { status: "unchanged" };
  return { status: "ready", action, previousHasTag };
}
