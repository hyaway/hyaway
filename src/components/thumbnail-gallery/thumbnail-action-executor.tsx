// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  createContext,
  use,
  useCallback,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { IconTagMinus, IconTagPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  THUMBNAIL_UTILITY_ACTION_DEFINITIONS,
} from "./thumbnail-action-definitions";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import { getFileIdsFromFileId } from "./use-thumbnail-gallery-view";
import type { ReactNode } from "react";
import type { QueryClient } from "@tanstack/react-query";
import type {
  FileMetadata,
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";
import type { RatingOperation } from "@/lib/file-rating-operations";
import type { FileAction } from "@/hooks/use-file-actions";
import type {
  ThumbnailCommandAction,
  ThumbnailCommandType,
  ThumbnailSimpleCommandType,
  ThumbnailUtilityCommandType,
} from "@/stores/thumbnail-interaction-settings-store";
import {
  CanvasType,
  Permission,
  ServiceType,
  isNumericalRatingService,
} from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { hideFileIdsInViewCaches } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import {
  useFileManagementActionFactory,
  useFileOpeningActionFactory,
  useFilePageActionFactory,
} from "@/hooks/use-file-actions";
import { useFileRatingActions } from "@/hooks/use-file-rating-actions";
import { useFileTagActions } from "@/hooks/use-file-tag-actions";
import { useReviewQueueNavigation } from "@/hooks/use-review-queue-navigation";
import { getConfiguredRatingOperation } from "@/lib/file-rating-operations";
import { getConfiguredTagOperation } from "@/lib/file-tag-operations";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import { useReviewQueueRemaining } from "@/stores/review-queue-store";
import { useThumbnailActionBindings } from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { useSearchQueriesActions } from "@/stores/search-queries-store";
import { getServices } from "@/integrations/hydrus-api/api-client";
import { singleFileMetadataOptions } from "@/integrations/hydrus-api/queries/file-metadata-query-options";
import { createTagItems } from "@/lib/tag-sidebar-items";
import { notifyFileOperationFailure } from "@/lib/file-operation-feedback";
import { FileTagsSheet } from "@/components/tag/file-tags-sheet";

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
  rating?: {
    operation: RatingOperation;
    service: RatingServiceInfo;
    value: RatingValue | undefined;
  };
}

function withAvailability(
  action: FileAction,
  disabledReason?: string,
): ThumbnailCommand {
  const reason =
    disabledReason ??
    (action.disabled ? action.title : undefined) ??
    (action.isPending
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
  type: ThumbnailCommandType | ThumbnailUtilityCommandType,
  onClick: () => void,
  disabledReason?: string,
  label?: string,
  isPending = false,
): ThumbnailCommand {
  const definition =
    type === "clearViews" || type === "clearViewtime"
      ? THUMBNAIL_UTILITY_ACTION_DEFINITIONS[type]
      : THUMBNAIL_ACTION_DEFINITIONS[type];
  return withAvailability(
    {
      id: type,
      label: label ?? definition.label,
      icon: definition.icon,
      onClick,
      isPending,
      variant:
        type === "clearViews" || type === "clearViewtime"
          ? "destructive"
          : undefined,
    },
    disabledReason,
  );
}

function createFileMutationObserver(client: QueryClient) {
  const cache = client.getMutationCache();
  const listeners = new Map<number, Set<() => void>>();
  let unsubscribe: (() => void) | undefined;

  return {
    subscribe(fileId: number, listener: () => void) {
      let fileListeners = listeners.get(fileId);
      if (!fileListeners) {
        fileListeners = new Set();
        listeners.set(fileId, fileListeners);
      }
      fileListeners.add(listener);
      unsubscribe ??= cache.subscribe((event) => {
        if (
          event.type !== "added" &&
          event.type !== "updated" &&
          event.type !== "removed"
        )
          return;
        for (const [id, callbacks] of listeners) {
          if (mutationTargetsFile(event.mutation.state.variables, id)) {
            for (const callback of callbacks) callback();
          }
        }
      });
      return () => {
        fileListeners.delete(listener);
        if (fileListeners.size === 0) listeners.delete(fileId);
        if (listeners.size === 0) {
          unsubscribe?.();
          unsubscribe = undefined;
        }
      };
    },
    snapshot(fileId: number) {
      return cache
        .findAll({
          status: "pending",
          predicate: (mutation) =>
            mutationTargetsFile(mutation.state.variables, fileId),
        })
        .map((mutation) => mutation.mutationId)
        .join(",");
    },
  };
}

type FileMutationObserver = ReturnType<typeof createFileMutationObserver>;

const statisticsKeys = Object.values(FILE_VIEWING_STATISTICS_MUTATION_KEYS).map(
  ([key]) => key,
);

function isClearingStatistics(client: QueryClient, fileId: number) {
  return (
    client.isMutating({
      predicate: (mutation) =>
        statisticsKeys.some(
          (key) => mutation.options.mutationKey?.[0] === key,
        ) && mutationTargetsFile(mutation.state.variables, fileId),
    }) > 0
  );
}

type TagPanel = {
  fileId: number;
  metadata?: FileMetadata;
};

function useThumbnailActionExecutor(
  surface: "gallery" | "filmstrip",
  showTags: (panel: TagPanel) => void,
) {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { createOrReuseSearchFromTags } = useSearchQueriesActions();
  const tagSearchPending = useRef(new Set<number>());
  const { readMetadata, infoMode, reviewSource, reviewFileIds } =
    useThumbnailGalleryItemContext();
  const bindings = useThumbnailActionBindings();
  const buttons = useQuickActionButtons();
  const configured = [
    ...(surface === "gallery" ? [bindings.primary, bindings.secondary] : []),
    ...buttons.map((button) => button.action),
  ];
  const { forFile: management } = useFileManagementActionFactory(readMetadata);
  const opening = useFileOpeningActionFactory();
  const scratchpad = useFilePageActionFactory();
  const {
    setRating,
    toggleRating,
    getError: getRatingError,
    getService: getRatingService,
    getServiceName: getRatingServiceName,
    isPendingNow: isRatingPending,
  } = useFileRatingActions(
    readMetadata,
    configured.some(
      (action) => action.type === "rating" || action.type === "ratingMenu",
    ),
  );
  const {
    updateTag,
    getError: getTagError,
    getServiceName: getTagServiceName,
    isPendingNow: isTagPending,
  } = useFileTagActions(
    readMetadata,
    configured.some((action) => action.type === "tag"),
  );
  const { mutate: clearViews } = useClearFileViewsMutation();
  const { mutate: clearViewtime } = useClearFileViewtimeMutation();
  const { hasPermission, isFetched } = usePermissions();
  const canEditTimes = isFetched && hasPermission(Permission.EDIT_FILE_TIMES);
  const { startReview, addToReview } = useReviewQueueNavigation();
  const queueRemaining = useReviewQueueRemaining();
  const observer = useMemo(() => createFileMutationObserver(client), [client]);

  const resolve = useCallback(
    (
      item: ThumbnailItemActionData,
      input:
        | ThumbnailCommandAction
        | ThumbnailSimpleCommandType
        | ThumbnailUtilityCommandType,
      hideReviewActions: boolean,
      pending: string,
    ): ThumbnailCommand => {
      const action:
        ThumbnailCommandAction | { type: ThumbnailUtilityCommandType } =
        typeof input === "string" ? { type: input } : input;
      const fileId = item.file_id;
      const permanentlyDeleted = item.is_deleted && !item.is_trashed;
      const noPending = pending === "" ? false : undefined;
      const unavailable = (reason: string) =>
        command(action.type, () => {}, reason);

      switch (action.type) {
        case "showTags":
        case "tagSearch": {
          const namespace =
            action.type === "tagSearch"
              ? (action.namespace?.trim().toLowerCase() ?? "")
              : "";
          const reason =
            !isFetched || !hasPermission(Permission.SEARCH_FOR_AND_FETCH_FILES)
              ? "No permission to search for and fetch files."
              : namespace.includes(":")
                ? "Enter the namespace without a colon."
                : action.type === "tagSearch" && !namespace
                  ? "Choose a namespace."
                  : undefined;
          if (action.type === "showTags")
            return command(
              action.type,
              () =>
                showTags({
                  fileId,
                  metadata: readMetadata(client, fileId),
                }),
              reason,
              "Show file tags",
            );
          const search = async () => {
            if (tagSearchPending.current.has(fileId)) {
              toast.warning(
                "A tag search is already being prepared for this file.",
              );
              return;
            }
            tagSearchPending.current.add(fileId);
            try {
              const cached = readMetadata(client, fileId);
              const known =
                cached?.tags !== undefined
                  ? cached
                  : item.tags !== undefined
                    ? item
                    : undefined;
              const [metadata, services] = await Promise.all([
                known ??
                  client.fetchQuery({
                    ...singleFileMetadataOptions(fileId),
                    staleTime: 0,
                  }),
                client.ensureQueryData({
                  queryKey: ["getServices"],
                  queryFn: getServices,
                }),
              ]);
              const serviceKey = Object.entries(services.services).find(
                ([, service]) => service.type === ServiceType.ALL_KNOWN_TAGS,
              )?.[0];
              if (!serviceKey)
                throw new Error("The all known tags service is unavailable.");
              if (metadata.tags === undefined)
                throw new Error("Tag metadata is unavailable for this file.");
              const tags = createTagItems([metadata], serviceKey)
                .filter((tag) => tag.namespace === namespace)
                .map((tag) => `${tag.namespace}:${tag.tag}`);
              if (tags.length === 0) {
                toast.warning(`No ${namespace} tags for this file.`);
                return;
              }
              const searchId = createOrReuseSearchFromTags(
                tags,
                action.combinator ?? "or",
              );
              await navigate({ to: "/search/$searchId", params: { searchId } });
            } catch (error) {
              notifyFileOperationFailure("Could not open a tag search.", error);
            } finally {
              tagSearchPending.current.delete(fileId);
            }
          };
          return command(
            action.type,
            () => {
              void search();
            },
            reason,
            `Search ${action.combinator === "and" ? "all" : "any"} matching ${namespace || "namespace"}`,
          );
        }
        case "archive":
        case "trash":
          return withAvailability(
            management(item, reviewSource, noPending)[action.type],
          );
        case "openInNewTab":
          return withAvailability(opening(item).openInNewTab);
        case "download":
        case "openOriginal":
        case "openThumbnail":
          if (permanentlyDeleted)
            return unavailable(
              action.type === "download"
                ? "This file is not available to download."
                : action.type === "openOriginal"
                  ? "The original file is unavailable."
                  : "The thumbnail is unavailable.",
            );
          return withAvailability(opening(item)[action.type]);
        case "scratchpad":
          if (permanentlyDeleted)
            return unavailable("This file cannot be sent to the scratchpad.");
          return withAvailability(scratchpad(fileId, reviewSource, noPending));
        case "newReview":
        case "addToReview": {
          const reason = hideReviewActions
            ? "Review actions are unavailable in this view."
            : action.type === "addToReview" && queueRemaining === 0
              ? "There is no review queue to add to."
              : undefined;
          return command(
            action.type,
            () => {
              const ids = reviewFileIds
                ? getFileIdsFromFileId(reviewFileIds, fileId)
                : [fileId];
              if (action.type === "newReview") startReview(ids, reviewSource);
              else addToReview(ids, reviewSource);
            },
            reason,
          );
        }
        case "hideFromView":
          return command(
            action.type,
            () => hideFileIdsInViewCaches(client, [fileId], reviewSource),
            reviewSource
              ? undefined
              : "This view has no source gallery to hide files from.",
          );
        case "clearViews":
        case "clearViewtime": {
          const isPending =
            pending !== "" && isClearingStatistics(client, fileId);
          const reason = !canEditTimes
            ? "No permission to edit file viewing statistics."
            : readMetadata(client, fileId)?.file_viewing_statistics ===
                undefined
              ? "Load the current viewing statistics before clearing them."
              : isPending
                ? "A viewing-statistics clear is already in progress for this file."
                : undefined;
          return command(
            action.type,
            () => {
              if (isClearingStatistics(client, fileId)) {
                toast.error(
                  "A viewing-statistics clear is already in progress for this file.",
                );
                return;
              }
              const statistics = readMetadata(
                client,
                fileId,
              )?.file_viewing_statistics;
              if (!statistics) {
                toast.error(
                  "Load the current viewing statistics before clearing them.",
                );
                return;
              }
              const current = statistics.find(
                (stat) => stat.canvas_type === CanvasType.CLIENT_API,
              );
              if (!current) return;
              if (
                !Number.isSafeInteger(current.views) ||
                current.views < 0 ||
                !Number.isFinite(current.viewtime) ||
                current.viewtime < 0
              ) {
                toast.error(
                  "The current Client API viewing statistics are invalid.",
                );
                return;
              }
              if (action.type === "clearViews") {
                if (current.views !== 0)
                  clearViews({ fileId, currentViewtime: current.viewtime });
              } else if (current.viewtime !== 0) {
                clearViewtime({ fileId, currentViews: current.views });
              }
            },
            reason,
            undefined,
            isPending,
          );
        }
        case "rating": {
          const operation = getConfiguredRatingOperation(action.operation);
          if ("error" in operation) return unavailable(operation.error);
          if (operation.type === "set" && operation.value === null)
            return unavailable("Choose a rating value.");
          const value =
            item.ratings?.[operation.serviceKey] ??
            (item.ratings === undefined ? undefined : null);
          const selected =
            operation.type === "set" && value === operation.value;
          const service = getRatingService(operation.serviceKey);
          const serviceName =
            getRatingServiceName(operation.serviceKey) ?? operation.serviceKey;
          let label: string;
          if (operation.type === "adjust") {
            label = `${operation.delta === 1 ? "Increase" : "Decrease"} ${serviceName} by 1`;
          } else if (operation.value === true) {
            label = `${selected ? "Remove from" : "Add to"} ${serviceName}`;
          } else if (operation.value === false) {
            label = selected
              ? `Clear dislike in ${serviceName}`
              : `Dislike in ${serviceName}`;
          } else if (selected) {
            label = `Clear rating for ${serviceName}`;
          } else {
            const ratingValue =
              service && isNumericalRatingService(service)
                ? `${operation.value}/${service.max_stars}`
                : String(operation.value);
            label = `Set ${serviceName} to ${ratingValue}`;
          }
          const result = command(
            action.type,
            () => toggleRating(operation, fileId),
            getRatingError(operation, fileId) ??
              (operation.type === "set" && item.ratings === undefined
                ? "Load the current rating before toggling it."
                : undefined),
            label,
            isRatingPending(operation.serviceKey, fileId),
          );
          return service
            ? { ...result, rating: { operation, service, value } }
            : result;
        }
        case "tag": {
          const operation = getConfiguredTagOperation(action.operation);
          if ("error" in operation) return unavailable(operation.error);
          const result = command(
            action.type,
            () => updateTag(operation, fileId),
            getTagError(operation, fileId),
            `${operation.type === "add" ? "Add" : "Remove"} "${operation.tag}" ${operation.type === "add" ? "to" : "from"} ${getTagServiceName(operation.serviceKey) ?? operation.serviceKey}`,
            isTagPending(operation.serviceKey, fileId),
          );
          return {
            ...result,
            icon: operation.type === "add" ? IconTagPlus : IconTagMinus,
          };
        }
        default:
          action satisfies never;
          throw new Error("Unhandled thumbnail command.");
      }
    },
    [
      addToReview,
      canEditTimes,
      clearViews,
      clearViewtime,
      client,
      getRatingError,
      getRatingService,
      getRatingServiceName,
      getTagError,
      getTagServiceName,
      hasPermission,
      isFetched,
      isRatingPending,
      isTagPending,
      navigate,
      createOrReuseSearchFromTags,
      management,
      opening,
      queueRemaining,
      readMetadata,
      reviewFileIds,
      reviewSource,
      scratchpad,
      toggleRating,
      startReview,
      showTags,
      updateTag,
    ],
  );
  return useMemo(
    () => ({
      resolve,
      observer,
      infoMode,
      reviewSource,
      queueRemaining,
      setRating,
      isRatingPending,
      getRatingService,
    }),
    [
      resolve,
      observer,
      infoMode,
      reviewSource,
      queueRemaining,
      setRating,
      isRatingPending,
      getRatingService,
    ],
  );
}

type ThumbnailActionExecutor = ReturnType<typeof useThumbnailActionExecutor>;
const ThumbnailActionExecutorContext =
  createContext<ThumbnailActionExecutor | null>(null);
const ThumbnailTagsFileIdContext = createContext<number | undefined>(undefined);

export function ThumbnailActionsProvider({
  children,
  surface,
}: {
  children: ReactNode;
  surface: "gallery" | "filmstrip";
}) {
  const [tagPanel, setTagPanel] = useState<TagPanel | null>(null);
  const executor = useThumbnailActionExecutor(surface, setTagPanel);
  return (
    <ThumbnailActionExecutorContext value={executor}>
      <ThumbnailTagsFileIdContext value={tagPanel?.fileId}>
        {children}
      </ThumbnailTagsFileIdContext>
      {tagPanel && (
        <FileTagsSheet
          key={tagPanel.fileId}
          fileId={tagPanel.fileId}
          initialMetadata={tagPanel.metadata}
          onClose={() => setTagPanel(null)}
        />
      )}
    </ThumbnailActionExecutorContext>
  );
}

function useExecutor() {
  const executor = use(ThumbnailActionExecutorContext);
  if (!executor)
    throw new Error("Thumbnail actions require a surface action provider.");
  return executor;
}

function useFilePending(observer: FileMutationObserver, fileId: number) {
  const subscribe = useCallback(
    (listener: () => void) => observer.subscribe(fileId, listener),
    [observer, fileId],
  );
  const snapshot = useCallback(
    () => observer.snapshot(fileId),
    [observer, fileId],
  );
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

export function useThumbnailItemActions(
  item: ThumbnailItemActionData,
  hideReviewActions = false,
) {
  const executor = useExecutor();
  const tagsFileId = use(ThumbnailTagsFileIdContext);
  const isTagsOpen = tagsFileId === item.file_id;
  const pending = useFilePending(executor.observer, item.file_id);
  return useMemo(
    () => ({
      getCommand: (
        action:
          | ThumbnailCommandAction
          | ThumbnailSimpleCommandType
          | ThumbnailUtilityCommandType,
      ) => executor.resolve(item, action, hideReviewActions, pending),
      infoMode: executor.infoMode,
      reviewSource: executor.reviewSource,
      queueRemaining: executor.queueRemaining,
      getRatingService: executor.getRatingService,
      isTagsOpen,
    }),
    [executor, item, hideReviewActions, pending, isTagsOpen],
  );
}

export type ThumbnailItemActions = ReturnType<typeof useThumbnailItemActions>;

export function useThumbnailRatingActions(fileId: number) {
  const executor = useExecutor();
  const pending = useFilePending(executor.observer, fileId);
  return {
    setRating: executor.setRating,
    isPending: (serviceKey: string) =>
      pending !== "" && executor.isRatingPending(serviceKey, fileId),
  };
}
