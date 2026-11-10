// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useNavigate } from "@tanstack/react-router";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import {
  IconCards,
  IconClockX,
  IconExternalLink,
  IconEyeOff,
} from "@tabler/icons-react";

import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";

import type { FileMetadata } from "@/integrations/hydrus-api/models";

import { CanvasType } from "@/integrations/hydrus-api/models";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from "@/components/ui-primitives/context-menu";
import { useFileActions } from "@/hooks/use-file-actions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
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

const VIEWING_STATISTICS_MUTATION_ROOTS = Object.values(
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
).map(([root]) => root);

/** Get Client API viewing statistics from file metadata */
function getClientApiStats(item: ThumbnailGalleryItemContextMenuProps["item"]) {
  return item.file_viewing_statistics?.find(
    (stat) => stat.canvas_type === CanvasType.CLIENT_API,
  );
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

  const clearViewtimeMutation = useClearFileViewtimeMutation();
  const clearViewsMutation = useClearFileViewsMutation();
  const pendingStatistics = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) =>
        VIEWING_STATISTICS_MUTATION_ROOTS.some(
          (root) => mutation.options.mutationKey?.[0] === root,
        ),
    },
    select: (mutation) => ({
      key: mutation.options.mutationKey?.[0],
      variables: mutation.state.variables,
    }),
  });
  const isStatisticPending = (key: ReadonlyArray<string>) =>
    pendingStatistics.some((mutation) => {
      const variables = mutation.variables;
      return (
        mutation.key === key[0] &&
        typeof variables === "object" &&
        variables !== null &&
        "fileId" in variables &&
        variables.fileId === item.file_id
      );
    });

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

  // Get current Client API stats for preserving values
  const clientApiStats = getClientApiStats(item);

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

  const handleClearViewtime = () => {
    clearViewtimeMutation.mutate({
      fileId: item.file_id,
      currentViews: clientApiStats?.views ?? 0,
    });
  };

  const handleClearViews = () => {
    clearViewsMutation.mutate({
      fileId: item.file_id,
      currentViewtime: clientApiStats?.viewtime ?? 0,
    });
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
          onClick={handleClearViewtime}
          variant="destructive"
          disabled={isStatisticPending(
            FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViewtime,
          )}
        >
          <IconClockX />
          Clear API viewtime
        </ContextMenuItem>
      )}
      {showClearViews && (
        <ContextMenuItem
          onClick={handleClearViews}
          variant="destructive"
          disabled={isStatisticPending(
            FILE_VIEWING_STATISTICS_MUTATION_KEYS.clearViews,
          )}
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
