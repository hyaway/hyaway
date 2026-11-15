// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { use } from "react";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";
import { THUMBNAIL_ACTION_DEFINITIONS } from "./thumbnail-action-definitions";
import { ThumbnailActionRuntimeContext } from "./thumbnail-item-actions-context";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileAction } from "@/hooks/use-file-actions";
import type {
  ThumbnailCommandAction,
  ThumbnailCommandType,
  ThumbnailSimpleCommandType,
} from "@/stores/thumbnail-interaction-settings-store";
import { getConfiguredRatingOperation } from "@/lib/file-rating-operations";
import { getConfiguredTagOperation } from "@/lib/file-tag-operations";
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
  const commands: Partial<
    Record<ThumbnailSimpleCommandType, ThumbnailCommand>
  > = {
    ...runtime.statistics,
    ...runtime.review?.commands,
  };
  if (runtime.opening) {
    const opening = runtime.opening.map((group) => ({
      ...group,
      actions: group.actions.map((action) => withAvailability(action)),
    }));
    const navigation = opening.find((group) => group.id === "navigation");
    if (navigation) actionGroups.push(navigation);
    const fileActions = new Map(
      opening.flatMap((group) =>
        group.actions.map((action) => [action.id, action] as const),
      ),
    );
    const bind = (type: ThumbnailCommandType, id: string, reason: string) =>
      fileActions.get(id) ?? command(type, () => toast.warning(reason), reason);
    commands.openInNewTab = bind(
      "openInNewTab",
      "open-details-new-tab",
      "Opening this file in a new tab is unavailable.",
    );
    if (permanentlyDeleted) {
      commands.download = command(
        "download",
        () => {},
        "This file is not available to download.",
      );
      commands.openOriginal = command(
        "openOriginal",
        () => {},
        "The original file is unavailable.",
      );
      commands.openThumbnail = command(
        "openThumbnail",
        () => {},
        "The thumbnail is unavailable.",
      );
    } else {
      commands.download = bind(
        "download",
        "download",
        "This file is not available to download.",
      );
      commands.openOriginal = bind(
        "openOriginal",
        "open-new-tab",
        "The original file is unavailable.",
      );
      commands.openThumbnail = bind(
        "openThumbnail",
        "view-thumbnail",
        "The thumbnail is unavailable.",
      );
    }
  }
  if (runtime.management) {
    const management = {
      archive: withAvailability(runtime.management.archive),
      unarchive: withAvailability(runtime.management.unarchive),
      trash: withAvailability(runtime.management.trash),
      undelete: withAvailability(runtime.management.untrash),
    };
    Object.assign(commands, management);
    if (!permanentlyDeleted)
      actionGroups.push({
        id: "management",
        actions: [
          item.is_trashed ? management.undelete : management.trash,
          item.is_inbox ? management.archive : management.unarchive,
        ],
      });
  }
  if (runtime.scratchpad) {
    const actions = runtime.scratchpad.map((action) =>
      withAvailability(action),
    );
    commands.scratchpad = permanentlyDeleted
      ? command(
          "scratchpad",
          () => {},
          "This file cannot be sent to the scratchpad.",
        )
      : (actions.find((action) => action.id === "add-to-scratchpad") ??
        command(
          "scratchpad",
          () => {},
          "This file cannot be sent to the scratchpad.",
        ));
    if (!permanentlyDeleted) actionGroups.push({ id: "pages", actions });
  }
  if (runtime.opening && !permanentlyDeleted) {
    const external = runtime.opening.find((group) => group.id === "external");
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
      const action = typeof input === "string" ? { type: input } : input;
      if (action.type === "rating") {
        if (!runtime.ratings)
          throw new Error("Thumbnail rating runtime is not mounted.");
        const operation = getConfiguredRatingOperation(action.operation);
        if ("error" in operation)
          return command("rating", () => {}, operation.error);
        const error = runtime.ratings.getError(operation, item.file_id);
        const label =
          operation.type === "adjust"
            ? operation.delta === 1
              ? "Increment"
              : "Decrement"
            : operation.value === null
              ? "Clear rating"
              : operation.value === true
                ? "Like"
                : operation.value === false
                  ? "Dislike"
                  : `Set rating to ${operation.value}`;
        const ratings = runtime.ratings;
        return {
          ...command(
            "rating",
            () => ratings.setRating(operation, item.file_id),
            error,
          ),
          label: `${label} · ${ratings.getServiceName(operation.serviceKey) ?? operation.serviceKey}`,
        };
      }
      if (action.type === "tag") {
        if (!runtime.tags)
          throw new Error("Thumbnail tag runtime is not mounted.");
        const operation = getConfiguredTagOperation(action.operation);
        if ("error" in operation)
          return command("tag", () => {}, operation.error);
        const tags = runtime.tags;
        return {
          ...command(
            "tag",
            () => tags.updateTag(operation, item.file_id),
            tags.getError(operation, item.file_id),
          ),
          label: `${operation.type === "add" ? "Add" : "Remove"} tag: ${operation.tag} · ${tags.getServiceName(operation.serviceKey) ?? operation.serviceKey}`,
        };
      }
      const resolved = commands[action.type];
      if (!resolved)
        throw new Error(
          `Thumbnail command runtime is not mounted: ${action.type}`,
        );
      return resolved;
    },
    queueRemaining: runtime.review?.queueRemaining ?? 0,
    infoMode,
    reviewSource,
  };
}

export type ThumbnailItemActions = ReturnType<typeof useThumbnailItemActions>;
