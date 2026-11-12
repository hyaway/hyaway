// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileOperationAvailability } from "./file-operation-results";
import { MIN_CREATE_PAGE_CLIENT_API_VERSION } from "@/integrations/hydrus-api/models";

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "permissions-loading": "Checking scratchpad permission.",
  "missing-permission": "No permission to manage Hydrus pages.",
  "api-version-loading": "Checking Hydrus API version.",
  "api-version-failed": "Hydrus API version could not be loaded.",
  "unsupported-api": "Adding files to scratchpad requires a newer Hydrus API.",
  pending: "This file is already being added to scratchpad.",
} as const;

export type ScratchpadUnavailableReason = keyof typeof UNAVAILABLE_MESSAGES;
export type ScratchpadAvailability = Exclude<
  FileOperationAvailability<ScratchpadUnavailableReason>,
  { status: "unchanged" }
>;

export function resolveAddToScratchpad(
  fileId: number,
  capabilities: {
    canManagePages: boolean | undefined;
    apiVersion: number | undefined;
    apiVersionFailed: boolean;
    isPending: boolean;
  },
): ScratchpadAvailability {
  const unavailable = (
    reason: ScratchpadUnavailableReason,
  ): ScratchpadAvailability => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
  });
  if (!Number.isSafeInteger(fileId) || fileId <= 0)
    return unavailable("invalid-file");
  if (capabilities.canManagePages === undefined)
    return unavailable("permissions-loading");
  if (!capabilities.canManagePages) return unavailable("missing-permission");
  if (capabilities.apiVersion === undefined) {
    return unavailable(
      capabilities.apiVersionFailed
        ? "api-version-failed"
        : "api-version-loading",
    );
  }
  if (capabilities.apiVersion < MIN_CREATE_PAGE_CLIENT_API_VERSION)
    return unavailable("unsupported-api");
  if (capabilities.isPending) return unavailable("pending");
  return { status: "ready" };
}
