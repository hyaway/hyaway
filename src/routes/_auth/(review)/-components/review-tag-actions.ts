// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type { TagRestoreEntry } from "@/stores/review-queue-store";
import type { ValidSecondarySwipeAction } from "@/stores/review-settings-store";
import type {
  FileMetadata,
  FileTagUpdate,
  UpdateFileTagsOptions,
} from "@/integrations/hydrus-api/models";
import { ContentUpdateAction } from "@/integrations/hydrus-api/models";
import { getTagActionStateChange } from "@/integrations/hydrus-api/queries/tags";

export function getReviewUndoTagUpdates(
  entries: ReadonlyArray<TagRestoreEntry>,
): Array<FileTagUpdate> {
  return entries.map((entry) => {
    let action: ContentUpdateAction;
    switch (entry.actionType) {
      case "add":
        action = ContentUpdateAction.DELETE;
        break;
      case "remove":
        action = ContentUpdateAction.ADD;
        break;
      default:
        entry.actionType satisfies never;
        throw new Error("Unhandled Review tag action.");
    }
    return { serviceKey: entry.serviceKey, tag: entry.tag, action };
  });
}

export function executeSecondaryTagActions(
  actions: Array<ValidSecondarySwipeAction>,
  fileId: number,
  metadata: Pick<FileMetadata, "tags"> | undefined,
  services: ReadonlySet<string>,
  canEdit: boolean,
  updateTags: (options: UpdateFileTagsOptions) => void,
): Array<TagRestoreEntry> {
  const restore: Array<TagRestoreEntry> = [];
  const changes: Array<FileTagUpdate> = [];
  if (!canEdit) return restore;
  for (const action of actions) {
    if (action.actionType !== "tag" || !services.has(action.serviceKey))
      continue;
    let contentAction: ContentUpdateAction;
    switch (action.type) {
      case "add":
        contentAction = ContentUpdateAction.ADD;
        break;
      case "remove":
        contentAction = ContentUpdateAction.DELETE;
        break;
      default:
        action satisfies never;
        throw new Error("Unhandled Review tag action.");
    }
    const known = metadata?.tags !== undefined;
    if (
      known &&
      !getTagActionStateChange(
        metadata,
        action.serviceKey,
        action.tag,
        contentAction,
      ).changed
    )
      continue;
    changes.push({
      serviceKey: action.serviceKey,
      tag: action.tag,
      action: contentAction,
    });
    if (known)
      restore.push({
        serviceKey: action.serviceKey,
        tag: action.tag,
        actionType: action.type,
      });
  }
  if (changes.length) updateTags({ file_id: fileId, changes });
  return restore;
}
