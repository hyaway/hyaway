// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconCards,
  IconClockX,
  IconExternalLink,
  IconEyeOff,
} from "@tabler/icons-react";

import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";

import type { FileMetadata } from "@/integrations/hydrus-api/models";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui-primitives/context-menu";
import { useFileActions } from "@/hooks/use-file-actions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useFileViewingStatisticsOperations } from "@/hooks/use-file-viewing-statistics-operations";
import {
  useReviewQueueActions,
  useReviewQueueRemaining,
} from "@/stores/review-queue-store";

interface ThumbnailGalleryItemContextMenuProps {
  item: Pick<
    FileMetadata,
    | "file_id"
    | "is_inbox"
    | "is_trashed"
    | "is_deleted"
    | "ext"
    | "filetype_human"
    | "mime"
    | "file_viewing_statistics"
  >;
  /** Hide review queue actions (useful when already in review context) */
  hideReviewActions?: boolean;
}

export function ThumbnailGalleryItemContextMenu(
  props: ThumbnailGalleryItemContextMenuProps,
) {
  return (
    <ContextMenuContent
      className={
        "bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
      }
    >
      <ThumbnailGalleryItemContextMenuBody {...props} />
    </ContextMenuContent>
  );
}

function ThumbnailGalleryItemContextMenuBody({
  item,
  hideReviewActions = false,
}: ThumbnailGalleryItemContextMenuProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setQueue, addToQueue } = useReviewQueueActions();
  const queueRemaining = useReviewQueueRemaining();
  const { reviewFileIds, infoMode, reviewSource, readMetadata } =
    useThumbnailGalleryItemContext();

  const statistics = useFileViewingStatisticsOperations(readMetadata);
  const clearViewsAvailability = statistics.getAvailability(
    "clearViews",
    item.file_id,
  );
  const clearViewtimeAvailability = statistics.getAvailability(
    "clearViewtime",
    item.file_id,
  );

  const actionGroups = useFileActions(item, {
    readMetadata,
    includeOpen: true,
    includeExternal: true,
    reviewSource,
  });

  const getFileIdsFromHere = () =>
    reviewFileIds
      ? getFileIdsFromFileId(reviewFileIds, item.file_id)
      : [item.file_id];

  const handleNewReview = () => {
    setQueue(getFileIdsFromHere(), reviewSource);
    navigate({ to: "/review" });
  };

  const handleAddToReview = () => {
    addToQueue(getFileIdsFromHere(), reviewSource);
    navigate({ to: "/review" });
  };

  const handleHideFromView = () => {
    hideFileIdsInViewCaches(queryClient, [item.file_id], reviewSource);
  };

  // Show clear actions based on infoMode
  const showClearViewtime = infoMode === "viewtime";
  const showClearViews = infoMode === "views";

  return (
    <>
      {/* Review actions */}
      {!hideReviewActions && (
        <>
          <ContextMenuItem onClick={handleNewReview}>
            <IconCards />
            New review from here
          </ContextMenuItem>
          {queueRemaining > 0 && (
            <ContextMenuItem onClick={handleAddToReview}>
              <span className="inline-flex items-center">
                <IconCards />
                <span className="-ml-1.5 text-xl font-normal [-webkit-text-stroke:3px_var(--color-muted)]">
                  +
                </span>
                <span className="ml-[-1ch] text-xl font-normal">+</span>
              </span>
              Add to review from here
            </ContextMenuItem>
          )}
        </>
      )}

      {/* Clear viewtime/views actions based on infoMode */}
      {(showClearViewtime || showClearViews) && !hideReviewActions && (
        <ContextMenuSeparator />
      )}
      {showClearViewtime && (
        <ContextMenuItem
          onClick={() => statistics.execute("clearViewtime", item.file_id)}
          variant="destructive"
          disabled={clearViewtimeAvailability.status === "unavailable"}
          title={
            clearViewtimeAvailability.status === "unavailable"
              ? clearViewtimeAvailability.message
              : undefined
          }
        >
          <IconClockX />
          Clear API viewtime
        </ContextMenuItem>
      )}
      {showClearViews && (
        <ContextMenuItem
          onClick={() => statistics.execute("clearViews", item.file_id)}
          variant="destructive"
          disabled={clearViewsAvailability.status === "unavailable"}
          title={
            clearViewsAvailability.status === "unavailable"
              ? clearViewsAvailability.message
              : undefined
          }
        >
          <IconClockX />
          Clear API views
        </ContextMenuItem>
      )}

      {actionGroups.length > 0 &&
        (!hideReviewActions || showClearViewtime || showClearViews) && (
          <ContextMenuSeparator />
        )}

      {actionGroups.map((group, groupIndex) => (
        <div key={group.id}>
          {groupIndex > 0 && <ContextMenuSeparator />}
          {group.actions.map((action) => (
            <ContextMenuItem
              key={action.id}
              onClick={action.disabled ? undefined : action.onClick}
              variant={action.variant}
              disabled={action.disabled}
              title={action.title}
            >
              <action.icon />
              {action.label}
              {action.external && (
                <IconExternalLink className="ml-auto opacity-50" />
              )}
            </ContextMenuItem>
          ))}
        </div>
      ))}

      {reviewSource && (
        <>
          {(!hideReviewActions ||
            showClearViewtime ||
            showClearViews ||
            actionGroups.length > 0) && <ContextMenuSeparator />}
          <ContextMenuItem onClick={handleHideFromView}>
            <IconEyeOff />
            Hide from view
          </ContextMenuItem>
        </>
      )}
    </>
  );
}
