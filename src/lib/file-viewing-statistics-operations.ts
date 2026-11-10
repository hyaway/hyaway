// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileOperationAvailability } from "./file-operation-results";
import { CanvasType } from "@/integrations/hydrus-api/models";

export type FileViewingStatisticsOperation = "clearViews" | "clearViewtime";
export type FileViewingStatisticsTarget = Pick<
  FileMetadata,
  "file_id" | "file_viewing_statistics"
>;

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "permissions-loading": "Checking viewing-statistics permission.",
  "missing-permission": "No permission to edit file viewing statistics.",
  "metadata-required":
    "Load the current viewing statistics before clearing them.",
  "invalid-statistics":
    "The current Client API viewing statistics are invalid.",
  pending: "A viewing-statistics clear is already in progress for this file.",
} as const;

export type FileViewingStatisticsUnavailableReason =
  keyof typeof UNAVAILABLE_MESSAGES;
export type FileViewingStatisticsAvailability =
  | Exclude<
      FileOperationAvailability<FileViewingStatisticsUnavailableReason>,
      { status: "ready" }
    >
  | { status: "ready"; views: number; viewtime: number };

export function resolveFileViewingStatisticsOperation(
  operation: FileViewingStatisticsOperation,
  target: FileViewingStatisticsTarget,
  capabilities: { canEditTimes: boolean | undefined; isPending: boolean },
): FileViewingStatisticsAvailability {
  const unavailable = (
    reason: FileViewingStatisticsUnavailableReason,
  ): FileViewingStatisticsAvailability => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
  });
  if (!Number.isSafeInteger(target.file_id) || target.file_id <= 0)
    return unavailable("invalid-file");
  if (capabilities.canEditTimes === undefined)
    return unavailable("permissions-loading");
  if (!capabilities.canEditTimes) return unavailable("missing-permission");
  if (capabilities.isPending) return unavailable("pending");
  if (target.file_viewing_statistics === undefined)
    return unavailable("metadata-required");
  const statistics = target.file_viewing_statistics.find(
    (stat) => stat.canvas_type === CanvasType.CLIENT_API,
  );
  if (!statistics) return { status: "unchanged" };
  if (
    !Number.isSafeInteger(statistics.views) ||
    statistics.views < 0 ||
    !Number.isFinite(statistics.viewtime) ||
    statistics.viewtime < 0
  )
    return unavailable("invalid-statistics");
  switch (operation) {
    case "clearViews":
      return statistics.views === 0
        ? { status: "unchanged" }
        : { status: "ready", views: 0, viewtime: statistics.viewtime };
    case "clearViewtime":
      return statistics.viewtime === 0
        ? { status: "unchanged" }
        : { status: "ready", views: statistics.views, viewtime: 0 };
    default:
      operation satisfies never;
      throw new Error("Unhandled viewing-statistics operation.");
  }
}
