// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  IconCards,
  IconClockX,
  IconExternalLink,
  IconEyeOff,
  IconHeart,
  IconPhoto,
} from "@tabler/icons-react";

import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";
import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { LinkOptions } from "@tanstack/react-router";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui-primitives/context-menu";
import { useFileActions } from "@/hooks/use-file-actions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { CanvasType, Permission } from "@/integrations/hydrus-api/models";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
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
  anchor?: Element;
  fileLink?: LinkOptions;
}

export function ThumbnailGalleryItemContextMenu(
  props: ThumbnailGalleryItemContextMenuProps,
) {
  return (
    <ContextMenuContent
      anchor={props.anchor}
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
  fileLink,
}: ThumbnailGalleryItemContextMenuProps) {
  const navigate = useNavigate();
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const queryClient = useQueryClient();
  const { setQueue, addToQueue } = useReviewQueueActions();
  const queueRemaining = useReviewQueueRemaining();
  const { reviewFileIds, infoMode, reviewSource, readMetadata } =
    useThumbnailGalleryItemContext();

  const { mutate: clearViews } = useClearFileViewsMutation();
  const { mutate: clearViewtime } = useClearFileViewtimeMutation();
  const { hasPermission, isFetched } = usePermissions();
  const statisticsKeys = Object.values(
    FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  ).map(([key]) => key);
  const statisticsFilter = {
    predicate: (mutation: {
      options: { mutationKey?: ReadonlyArray<unknown> };
      state: { variables: unknown };
    }) =>
      statisticsKeys.some((key) => mutation.options.mutationKey?.[0] === key) &&
      mutationTargetsFile(mutation.state.variables, item.file_id),
  };
  const statisticsPending = useIsMutating(statisticsFilter) > 0;
  const statisticsReason =
    !isFetched || !hasPermission(Permission.EDIT_FILE_TIMES)
      ? "No permission to edit file viewing statistics."
      : readMetadata(queryClient, item.file_id)?.file_viewing_statistics ===
          undefined
        ? "Load the current viewing statistics before clearing them."
        : statisticsPending
          ? "A viewing-statistics clear is already in progress for this file."
          : undefined;
  const clearStatistics = (field: "views" | "viewtime") => {
    if (statisticsReason) {
      toast.error(statisticsReason);
      return;
    }
    if (queryClient.isMutating(statisticsFilter)) {
      toast.error(
        "A viewing-statistics clear is already in progress for this file.",
      );
      return;
    }
    const metadata = readMetadata(queryClient, item.file_id);
    if (!metadata?.file_viewing_statistics) {
      toast.error("Load the current viewing statistics before clearing them.");
      return;
    }
    const statistics = metadata.file_viewing_statistics.find(
      (stat) => stat.canvas_type === CanvasType.CLIENT_API,
    );
    if (!statistics) return;
    if (
      !Number.isSafeInteger(statistics.views) ||
      statistics.views < 0 ||
      !Number.isFinite(statistics.viewtime) ||
      statistics.viewtime < 0
    ) {
      toast.error("The current Client API viewing statistics are invalid.");
      return;
    }
    switch (field) {
      case "views":
        if (statistics.views !== 0)
          clearViews({
            fileId: item.file_id,
            currentViewtime: statistics.viewtime,
          });
        break;
      case "viewtime":
        if (statistics.viewtime !== 0)
          clearViewtime({
            fileId: item.file_id,
            currentViews: statistics.views,
          });
        break;
      default:
        field satisfies never;
        throw new Error("Unhandled viewing statistic.");
    }
  };

  const actionGroups = useFileActions(item, {
    includeOpen: true,
    includeExternal: true,
    reviewSource,
  });
  const menuActionGroups = actionGroups.filter(
    (group) => group.id !== "external",
  );
  const pagesGroupIndex = menuActionGroups.findIndex(
    (group) => group.id === "pages",
  );
  menuActionGroups.splice(
    pagesGroupIndex < 0 ? menuActionGroups.length : pagesGroupIndex,
    0,
    { id: "ratings", actions: [] },
  );
  const openActions = actionGroups
    .filter((group) => group.id === "navigation" || group.id === "external")
    .flatMap((group) => group.actions);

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
  const newReviewItem = (
    <ContextMenuItem onClick={handleNewReview}>
      <IconCards />
      New review from here
    </ContextMenuItem>
  );

  return (
    <>
      {/* Review actions */}
      {!hideReviewActions &&
        (queueRemaining > 0 ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger className="gap-3">
              <IconCards />
              Review
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {newReviewItem}
              <ContextMenuItem onClick={handleAddToReview}>
                <span aria-hidden className="inline-flex items-center">
                  <IconCards />
                  <span className="-ml-1.5 text-xl font-normal [-webkit-text-stroke:3px_var(--color-muted)]">
                    +
                  </span>
                  <span className="ml-[-1ch] text-xl font-normal">+</span>
                </span>
                Add to review from here
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        ) : (
          newReviewItem
        ))}

      {/* Clear viewtime/views actions based on infoMode */}
      {(showClearViewtime || showClearViews) && !hideReviewActions && (
        <ContextMenuSeparator />
      )}
      {showClearViewtime && (
        <ContextMenuItem
          onClick={() => clearStatistics("viewtime")}
          variant="destructive"
          disabled={!!statisticsReason}
          title={statisticsReason}
        >
          <IconClockX />
          Clear API viewtime
        </ContextMenuItem>
      )}
      {showClearViews && (
        <ContextMenuItem
          onClick={() => clearStatistics("views")}
          variant="destructive"
          disabled={!!statisticsReason}
          title={statisticsReason}
        >
          <IconClockX />
          Clear API views
        </ContextMenuItem>
      )}

      {menuActionGroups.length > 0 &&
        (!hideReviewActions || showClearViewtime || showClearViews) && (
          <ContextMenuSeparator />
        )}

      {menuActionGroups.map((group, groupIndex) => {
        const isOpenGroup = group.id === "navigation";
        const actionItems = (isOpenGroup ? openActions : group.actions).map(
          (action) => (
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
          ),
        );

        return (
          <div key={group.id}>
            {groupIndex > 0 && <ContextMenuSeparator />}
            {isOpenGroup ? (
              <ContextMenuSub>
                <ContextMenuSubTrigger className="gap-3">
                  <IconPhoto />
                  Open
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                  {fileLink && (
                    <ContextMenuItem
                      render={
                        <Link to={fileLink.to} params={fileLink.params} />
                      }
                    >
                      <IconPhoto />
                      Open file
                    </ContextMenuItem>
                  )}
                  {actionItems}
                </ContextMenuSubContent>
              </ContextMenuSub>
            ) : group.id === "ratings" ? (
              <ContextMenuSub open={ratingsOpen} onOpenChange={setRatingsOpen}>
                <ContextMenuSubTrigger className="gap-3">
                  <IconHeart />
                  Ratings
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 max-h-[min(60dvh,var(--available-height))] min-w-56 backdrop-blur-sm">
                  {ratingsOpen && (
                    <ThumbnailGalleryRatingsMenuContent fileId={item.file_id} />
                  )}
                </ContextMenuSubContent>
              </ContextMenuSub>
            ) : (
              actionItems
            )}
          </div>
        );
      })}

      {reviewSource && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={handleHideFromView}>
            <IconEyeOff />
            Hide from view
          </ContextMenuItem>
        </>
      )}
    </>
  );
}
