// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useNavigate } from "@tanstack/react-router";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";
import { THUMBNAIL_ACTION_DEFINITIONS } from "./thumbnail-action-definitions";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileAction } from "@/hooks/use-file-actions";
import type { ThumbnailCommandType } from "@/stores/thumbnail-interaction-settings-store";
import { CanvasType, Permission } from "@/integrations/hydrus-api/models";
import { useFileActions } from "@/hooks/use-file-actions";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import {
  useReviewQueueActions,
  useReviewQueueRemaining,
} from "@/stores/review-queue-store";

export type ThumbnailItemActionData = Pick<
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

export interface ThumbnailCommand extends FileAction {
  disabledReason?: string;
}

function withAvailability(
  action: FileAction,
  disabledReason?: string,
): ThumbnailCommand {
  const reason =
    disabledReason ??
    (action.title && action.disabled
      ? action.title
      : action.isPending
        ? "This action is in progress."
        : action.disabled
          ? "This action is unavailable with the current permissions or API version."
          : undefined);
  return {
    ...action,
    disabled: Boolean(reason),
    disabledReason: reason,
    onClick: () => {
      if (reason) {
        toast.warning(reason);
        return;
      }
      action.onClick();
    },
  };
}

export function useThumbnailItemActions(
  item: ThumbnailItemActionData,
  hideReviewActions = false,
) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setQueue, addToQueue } = useReviewQueueActions();
  const queueRemaining = useReviewQueueRemaining();
  const { reviewFileIds, infoMode, reviewSource, readMetadata } =
    useThumbnailGalleryItemContext();
  const clearViewtime = useClearFileViewtimeMutation();
  const clearViews = useClearFileViewsMutation();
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
  const statisticsDisabledReason =
    !isFetched || !hasPermission(Permission.EDIT_FILE_TIMES)
      ? "No permission to edit file viewing statistics."
      : readMetadata(queryClient, item.file_id)?.file_viewing_statistics ===
          undefined
        ? "Load the current viewing statistics before clearing them."
        : statisticsPending
          ? "A viewing-statistics clear is already in progress for this file."
          : undefined;
  const clearStatistics = (field: "views" | "viewtime") => {
    if (statisticsDisabledReason) {
      toast.error(statisticsDisabledReason);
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
          clearViews.mutate({
            fileId: item.file_id,
            currentViewtime: statistics.viewtime,
          });
        break;
      case "viewtime":
        if (statistics.viewtime !== 0)
          clearViewtime.mutate({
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
  }).map((group) => ({
    ...group,
    actions: group.actions.map((action) => withAvailability(action)),
  }));
  const fileActions = new Map(
    actionGroups.flatMap((group) =>
      group.actions.map((action) => [action.id, action] as const),
    ),
  );
  const getFileIdsFromHere = () =>
    reviewFileIds
      ? getFileIdsFromFileId(reviewFileIds, item.file_id)
      : [item.file_id];
  const unavailable = (
    type: ThumbnailCommandType,
    reason: string,
  ): ThumbnailCommand => {
    const { label, icon } = THUMBNAIL_ACTION_DEFINITIONS[type];
    return {
      id: type,
      label,
      icon,
      disabled: true,
      disabledReason: reason,
      onClick: () => toast.warning(reason),
    };
  };
  const fromFileAction = (
    type: ThumbnailCommandType,
    id: string,
    reason: string,
  ) => fileActions.get(id) ?? unavailable(type, reason);
  const command = (
    type: ThumbnailCommandType,
    onClick: () => void,
    disabledReason?: string,
  ): ThumbnailCommand => {
    const { label, icon } = THUMBNAIL_ACTION_DEFINITIONS[type];
    return withAvailability(
      {
        id: type,
        label,
        icon,
        onClick,
        variant:
          type === "clearViews" || type === "clearViewtime"
            ? "destructive"
            : undefined,
      },
      disabledReason,
    );
  };
  const reviewDisabledReason = hideReviewActions
    ? "Review actions are unavailable in this view."
    : undefined;

  const commands: Record<ThumbnailCommandType, ThumbnailCommand> = {
    openInNewTab: fromFileAction(
      "openInNewTab",
      "open-details-new-tab",
      "Opening this file in a new tab is unavailable.",
    ),
    download: fromFileAction(
      "download",
      "download",
      "This file is not available to download.",
    ),
    openOriginal: fromFileAction(
      "openOriginal",
      "open-new-tab",
      "The original file is unavailable.",
    ),
    openThumbnail: fromFileAction(
      "openThumbnail",
      "view-thumbnail",
      "The thumbnail is unavailable.",
    ),
    archive: fromFileAction(
      "archive",
      "archive",
      "This file is already archived or cannot be archived.",
    ),
    unarchive: fromFileAction(
      "unarchive",
      "unarchive",
      "This file is already in the inbox or cannot be unarchived.",
    ),
    trash: fromFileAction(
      "trash",
      "delete",
      "This file is already trashed or permanently deleted.",
    ),
    undelete: fromFileAction(
      "undelete",
      "undelete",
      "This file is not in the trash.",
    ),
    scratchpad: fromFileAction(
      "scratchpad",
      "add-to-scratchpad",
      "This file cannot be sent to the scratchpad.",
    ),
    newReview: command(
      "newReview",
      () => {
        setQueue(getFileIdsFromHere(), reviewSource);
        void navigate({ to: "/review" });
      },
      reviewDisabledReason,
    ),
    addToReview: command(
      "addToReview",
      () => {
        addToQueue(getFileIdsFromHere(), reviewSource);
        void navigate({ to: "/review" });
      },
      reviewDisabledReason ??
        (queueRemaining === 0
          ? "There is no review queue to add to."
          : undefined),
    ),
    hideFromView: command(
      "hideFromView",
      () => {
        hideFileIdsInViewCaches(queryClient, [item.file_id], reviewSource);
      },
      reviewSource
        ? undefined
        : "This view has no source gallery to hide files from.",
    ),
    clearViewtime: command(
      "clearViewtime",
      () => clearStatistics("viewtime"),
      statisticsDisabledReason,
    ),
    clearViews: command(
      "clearViews",
      () => clearStatistics("views"),
      statisticsDisabledReason,
    ),
  };
  return { actionGroups, commands, queueRemaining, infoMode, reviewSource };
}

export type ThumbnailItemActions = ReturnType<typeof useThumbnailItemActions>;
