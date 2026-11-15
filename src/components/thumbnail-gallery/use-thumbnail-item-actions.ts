// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { use } from "react";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  resolveThumbnailCommand,
  withThumbnailActionAvailability as withAvailability,
} from "./thumbnail-action-definitions";
import { ThumbnailActionRuntimeContext } from "./thumbnail-item-actions-context";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileAction } from "@/hooks/use-file-actions";
import type {
  ThumbnailCommandAction,
  ThumbnailCommandType,
  ThumbnailSimpleCommandType,
} from "@/stores/thumbnail-interaction-settings-store";
import { CanvasType, Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import { useReviewQueueRemaining } from "@/stores/review-queue-store";
import { useReviewQueueNavigation } from "@/hooks/use-review-queue-navigation";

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
  | "ratings"
  | "tags"
>;

export interface ThumbnailCommand extends FileAction {
  disabledReason?: string;
}

function command(
  type: ThumbnailCommandType,
  onClick: () => void,
  disabledReason?: string,
): ThumbnailCommand {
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
}

export function useThumbnailStatisticsActions(item: ThumbnailItemActionData) {
  const queryClient = useQueryClient();
  const { readMetadata } = useThumbnailGalleryItemContext();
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
  return {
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
}

export type ThumbnailStatisticsActions = ReturnType<
  typeof useThumbnailStatisticsActions
>;

export function useThumbnailReviewActions(
  item: ThumbnailItemActionData,
  hideReviewActions = false,
) {
  const queryClient = useQueryClient();
  const { startReview, addToReview } = useReviewQueueNavigation();
  const queueRemaining = useReviewQueueRemaining();
  const { reviewFileIds, reviewSource } = useThumbnailGalleryItemContext();
  const getFileIdsFromHere = () =>
    reviewFileIds
      ? getFileIdsFromFileId(reviewFileIds, item.file_id)
      : [item.file_id];
  const reviewDisabledReason = hideReviewActions
    ? "Review actions are unavailable in this view."
    : undefined;

  const commands = {
    newReview: command(
      "newReview",
      () => {
        startReview(getFileIdsFromHere(), reviewSource);
      },
      reviewDisabledReason,
    ),
    addToReview: command(
      "addToReview",
      () => {
        addToReview(getFileIdsFromHere(), reviewSource);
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
  };
  return { commands, queueRemaining };
}

export type ThumbnailReviewActions = ReturnType<
  typeof useThumbnailReviewActions
>;

export function useThumbnailItemActions(item: ThumbnailItemActionData) {
  const runtime = use(ThumbnailActionRuntimeContext);
  const { infoMode, reviewSource } = useThumbnailGalleryItemContext();
  const permanentlyDeleted = item.is_deleted && !item.is_trashed;
  const actionGroups: Array<{ id: string; actions: Array<ThumbnailCommand> }> =
    [];
  const navigation = runtime.opening?.find(
    (group) => group.id === "navigation",
  );
  if (navigation)
    actionGroups.push({
      ...navigation,
      actions: navigation.actions.map((action) => withAvailability(action)),
    });
  if (!permanentlyDeleted) {
    if (runtime.management)
      actionGroups.push({
        id: "management",
        actions: [
          resolveThumbnailCommand({ item, runtime }, { type: "trash" }),
          resolveThumbnailCommand({ item, runtime }, { type: "archive" }),
        ],
      });
    if (runtime.scratchpad)
      actionGroups.push({
        id: "pages",
        actions: runtime.scratchpad.map((action) => withAvailability(action)),
      });
    const external = runtime.opening?.find((group) => group.id === "external");
    if (external)
      actionGroups.push({
        ...external,
        actions: external.actions.map((action) => withAvailability(action)),
      });
  }
  return {
    actionGroups,
    getCommand: (
      input: ThumbnailCommandAction | ThumbnailSimpleCommandType,
    ): ThumbnailCommand => {
      const action =
        typeof input === "string"
          ? THUMBNAIL_ACTION_DEFINITIONS[input].create()
          : input;
      return resolveThumbnailCommand({ item, runtime }, action);
    },
    queueRemaining: runtime.review?.queueRemaining ?? 0,
    infoMode,
    reviewSource,
  };
}

export type ThumbnailItemActions = ReturnType<typeof useThumbnailItemActions>;
