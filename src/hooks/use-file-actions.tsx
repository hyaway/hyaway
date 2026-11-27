// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconArchiveOff,
  IconFileDownload,
  IconGhost2,
  IconMovie,
  IconMusic,
  IconPhoto,
  IconRefresh,
  IconTrash,
  IconTrashOff,
} from "@tabler/icons-react";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { toast } from "sonner";

import { useFileActionUrls } from "@/hooks/use-url-with-api-key";
import { useFileManagementActions } from "@/hooks/use-file-management-actions";
import {
  getCachedSingleFileMetadata,
  hideFileIdsInViewCaches,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useAddFilesToScratchpadMutation } from "@/integrations/hydrus-api/queries/manage-pages";
import { useApiVersionQuery } from "@/integrations/hydrus-api/queries/access";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import {
  MIN_CREATE_PAGE_CLIENT_API_VERSION,
  Permission,
} from "@/integrations/hydrus-api/models";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import { useScratchpadHideSentFiles } from "@/stores/scratchpad-settings-store";
import { QUICK_ACTION_DEFINITIONS } from "@/lib/quick-actions";
import { useIsStandalonePwa } from "@/hooks/use-is-standalone-pwa";
import type { FileMetadataReader } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ComponentType, SVGProps } from "react";

export interface FileAction {
  id: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  onClick: () => void;
  variant?: "default" | "destructive";
  href?: string;
  download?: boolean;
  external?: boolean;
  isPending?: boolean;
  /** If true, the action is disabled (e.g., due to missing permissions) */
  disabled?: boolean;
  title?: string;
  /** If true, this action will always be in the overflow menu */
  overflowOnly?: boolean;
}

export interface FileActionsGroup {
  id: string;
  actions: Array<FileAction>;
}

export interface FileActions {
  groups: Array<FileActionsGroup>;
}

export interface BoundFileManagementActions {
  archive: FileAction;
  trash: FileAction;
}

// --- Management Actions (Trash/Archive) ---

const MANAGEMENT_PRESENTATION = {
  archive: { id: "archive", label: "Archive", icon: IconArchive },
  unarchive: { id: "unarchive", label: "Unarchive", icon: IconArchiveOff },
  trash: {
    id: "delete",
    label: "Trash",
    icon: IconTrash,
    variant: "destructive",
  },
  untrash: { id: "undelete", label: "Undelete", icon: IconTrashOff },
} satisfies Record<
  FileManagementOperation,
  Pick<FileAction, "id" | "label" | "icon" | "variant">
>;

export function useFileManagementActionFactory(
  readMetadata: FileMetadataReader = getCachedSingleFileMetadata,
) {
  const { run, isPending, isPendingNow, canManage } =
    useFileManagementActions();
  const queryClient = useQueryClient();
  const forFile = useCallback(
    (
      data: FileManagementTarget,
      reviewSource?: ReviewSource | Array<ReviewSource>,
      pending = isPendingNow(data.file_id),
    ): BoundFileManagementActions => {
      const bind = (
        selectOperation: (
          file: FileManagementTarget,
        ) => FileManagementOperation | undefined,
      ): FileAction => {
        const select = (
          file: FileManagementTarget | undefined,
        ): { operation: FileManagementOperation } | { reason: string } => {
          if (!file)
            return { reason: "The current file state is unavailable." };
          if (file.is_deleted && file.is_trashed !== true)
            return { reason: "This file is permanently deleted." };
          const operation = selectOperation(file);
          return operation
            ? { operation }
            : { reason: "The current file state is unavailable." };
        };
        const selected = select(data);
        const title =
          "reason" in selected
            ? selected.reason
            : !canManage
              ? "No permission to archive or trash files."
              : pending
                ? "A file-management operation is already in progress for this file."
                : undefined;
        return {
          ...("operation" in selected
            ? MANAGEMENT_PRESENTATION[selected.operation]
            : {
                id: "management-unavailable",
                label: "File management",
                icon: IconArchive,
              }),
          disabled: Boolean(title),
          title,
          isPending: pending,
          onClick: () => {
            const current = select(readMetadata(queryClient, data.file_id));
            if ("reason" in current) {
              toast.warning(current.reason);
              return;
            }
            run(current.operation, data.file_id, reviewSource);
          },
        };
      };
      return {
        archive: bind((file) =>
          file.is_inbox === undefined
            ? undefined
            : file.is_inbox
              ? "archive"
              : "unarchive",
        ),
        trash: bind((file) =>
          file.is_trashed === undefined
            ? undefined
            : file.is_trashed
              ? "untrash"
              : "trash",
        ),
      };
    },
    [canManage, isPendingNow, queryClient, readMetadata, run],
  );
  return { forFile, isPending };
}

export function useBoundFileManagementActions(
  data: FileManagementTarget,
  reviewSource?: ReviewSource | Array<ReviewSource>,
  readMetadata: FileMetadataReader = getCachedSingleFileMetadata,
): BoundFileManagementActions {
  const { forFile, isPending } = useFileManagementActionFactory(readMetadata);
  return forFile(data, reviewSource, isPending(data.file_id));
}

// --- Page Actions ---

export function useFilePageActionFactory() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { mutateAsync: addToScratchpad } = useAddFilesToScratchpadMutation();
  const { data: api } = useApiVersionQuery();
  const { hasPermission, isFetched } = usePermissions();
  const reason =
    !isFetched || !hasPermission(Permission.MANAGE_PAGES)
      ? "No permission to manage Hydrus pages."
      : !api
        ? "Checking Hydrus API version."
        : api.version < MIN_CREATE_PAGE_CLIENT_API_VERSION
          ? "Adding files to scratchpad requires a newer Hydrus API."
          : undefined;
  const scratchpadHideSentFiles = useScratchpadHideSentFiles();

  return useCallback(
    (
      fileId: number,
      reviewSource?: ReviewSource | Array<ReviewSource>,
      pending?: boolean,
    ): FileAction => {
      const pendingFilter = {
        mutationKey: ["addFilesToScratchpad"],
        predicate: (mutation: { state: { variables: unknown } }) =>
          mutationTargetsFile(mutation.state.variables, fileId),
      };
      const isPending = pending ?? queryClient.isMutating(pendingFilter) > 0;
      const handleAddToScratchpad = async () => {
        if (reason) {
          toast.error(reason);
          return;
        }
        if (queryClient.isMutating(pendingFilter)) {
          toast.error("This file is already being added to scratchpad.");
          return;
        }
        let pageKey: string;
        try {
          pageKey = await addToScratchpad({ file_id: fileId });
        } catch {
          return; // The mutation reports errors even after the menu unmounts.
        }
        if (scratchpadHideSentFiles) {
          hideFileIdsInViewCaches(queryClient, [fileId], reviewSource);
        }
        toast.success("Added to scratchpad", {
          action: {
            label: "Open scratchpad",
            onClick: () =>
              navigate({
                to: "/pages/$pageId",
                params: { pageId: pageKey },
              }),
          },
        });
      };
      return {
        id: "add-to-scratchpad",
        label: "Add to scratchpad",
        icon: IconGhost2,
        onClick: () => {
          void handleAddToScratchpad();
        },
        isPending,
        disabled: !!reason || isPending,
        title:
          reason ??
          (isPending
            ? "This file is already being added to scratchpad."
            : undefined),
      };
    },
    [queryClient, reason, addToScratchpad, scratchpadHideSentFiles, navigate],
  );
}

export function useFilePageActions({
  fileId,
  reviewSource,
}: {
  fileId: number;
  reviewSource?: ReviewSource | Array<ReviewSource>;
}): Array<FileAction> {
  const pending = useIsMutating({
    mutationKey: ["addFilesToScratchpad"],
    predicate: (mutation) =>
      mutationTargetsFile(mutation.state.variables, fileId),
  });
  return [useFilePageActionFactory()(fileId, reviewSource, pending > 0)];
}

// --- External Actions (Download/Open File/Thumbnail) ---

interface ExternalActionData {
  file_id: number;
  ext?: string;
  filetype_human?: string;
  mime: string;
}

function openExternalUrl(url: string, isStandalonePwa: boolean) {
  if (isStandalonePwa) {
    window.location.assign(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export function useFileOpeningActionFactory() {
  const getUrls = useFileActionUrls();
  const navigate = useNavigate();
  const isStandalonePwa = useIsStandalonePwa();
  return useCallback(
    (data: ExternalActionData) => {
      const { fileUrl, thumbnailUrl, downloadUrl } = getUrls(data.file_id);
      const mimeBasedIcon = data.mime.startsWith("image/")
        ? IconPhoto
        : data.mime.startsWith("video/")
          ? IconMovie
          : data.mime.startsWith("audio/")
            ? IconMusic
            : QUICK_ACTION_DEFINITIONS.openOriginal.icon;
      const openInNewTab = !isStandalonePwa;

      return {
        openInNewTab: isStandalonePwa
          ? {
              id: "open-details",
              ...QUICK_ACTION_DEFINITIONS.open,
              onClick: () => {
                navigate({
                  to: "/file/$fileId",
                  params: { fileId: String(data.file_id) },
                });
              },
              external: false,
            }
          : {
              id: "open-details-new-tab",
              ...QUICK_ACTION_DEFINITIONS.openInNewTab,
              onClick: () => {
                window.open(
                  `/file/${data.file_id}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              },
              href: `/file/${data.file_id}`,
              external: true,
            },
        download: {
          id: "download",
          label: "Download",
          icon: IconFileDownload,
          onClick: () => {
            const link = document.createElement("a");
            link.href = downloadUrl;
            link.download = "";
            link.click();
          },
          href: downloadUrl,
          download: true,
          overflowOnly: true,
        },
        openOriginal: {
          id: "open-new-tab",
          ...QUICK_ACTION_DEFINITIONS.openOriginal,
          icon: mimeBasedIcon,
          onClick: () => {
            openExternalUrl(fileUrl, isStandalonePwa);
          },
          href: fileUrl,
          external: openInNewTab,
          overflowOnly: true,
        },
        openThumbnail: {
          id: "view-thumbnail",
          ...QUICK_ACTION_DEFINITIONS.openThumbnail,
          onClick: () => {
            openExternalUrl(thumbnailUrl, isStandalonePwa);
          },
          href: thumbnailUrl,
          external: openInNewTab,
          overflowOnly: true,
        },
      };
    },
    [getUrls, navigate, isStandalonePwa],
  );
}

// --- Loading Placeholder Actions ---

export function useFileOpeningActions(
  data: ExternalActionData,
  includeThumbnail = true,
): [FileActionsGroup, FileActionsGroup] {
  const opening = useFileOpeningActionFactory()(data);
  const external = [opening.download, opening.openOriginal];
  if (includeThumbnail) external.push(opening.openThumbnail);
  return [
    { id: "navigation", actions: [opening.openInNewTab] },
    { id: "external", actions: external },
  ];
}

/**
 * Placeholder actions to show during loading states.
 * These maintain layout consistency while data is being fetched.
 */
export const LOADING_ACTIONS = [
  {
    id: "loading-trash",
    label: "Trash",
    icon: IconTrash,
    onClick: () => {},
    disabled: true,
  },
  {
    id: "loading-archive",
    label: "Archive",
    icon: IconArchive,
    onClick: () => {},
    disabled: true,
  },
] as const satisfies ReadonlyArray<FloatingFooterAction>;

// --- Main Composed Hook ---

interface UseFileActionsOptions {
  /** Include the "Open" action (navigate to file detail page) */
  includeOpen?: boolean;
  /** Include download and open in new tab actions */
  includeExternal?: boolean;
  /** Include the thumbnail action (set to false on detail page where full image is shown) */
  includeThumbnail?: boolean;
  /** Callback to refetch/refresh file data */
  onRefetch?: () => void;
  /** Whether refetch is in progress */
  isRefetching?: boolean;
  /** Source view to update if trashing should hide the item locally. */
  reviewSource?: ReviewSource | Array<ReviewSource>;
}

export function useFileActions(
  data: Pick<
    FileMetadata,
    | "file_id"
    | "is_inbox"
    | "is_trashed"
    | "is_deleted"
    | "ext"
    | "filetype_human"
    | "mime"
  >,
  options: UseFileActionsOptions,
): FileActions {
  const {
    includeOpen = false,
    includeExternal = true,
    includeThumbnail = true,
    onRefetch,
    isRefetching,
    reviewSource,
  } = options;

  const isPermanentlyDeleted = data.is_deleted && !data.is_trashed;

  // Always call hooks (rules of hooks), but conditionally include results
  const openingGroups = useFileOpeningActions(data, includeThumbnail);
  const managementActions = useBoundFileManagementActions(data, reviewSource);
  const pageActions = useFilePageActions({
    fileId: data.file_id,
    reviewSource,
  });

  const groups: Array<FileActionsGroup> = [];

  if (includeOpen && openingGroups[0].actions.length > 0) {
    groups.push(openingGroups[0]);
  }

  // Skip management and external actions for permanently deleted files
  if (!isPermanentlyDeleted) {
    groups.push({
      id: "management",
      actions: [managementActions.trash, managementActions.archive],
    });
    groups.push({ id: "pages", actions: pageActions });

    if (includeExternal) {
      groups.push(openingGroups[1]);
    }
  }

  // Add refetch action if callback provided
  if (onRefetch) {
    groups.push({
      id: "utility",
      actions: [
        {
          id: "refetch",
          label: "Refresh",
          icon: IconRefresh,
          onClick: onRefetch,
          isPending: isRefetching,
          overflowOnly: true,
        },
      ],
    });
  }

  return { groups };
}
