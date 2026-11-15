// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconArchiveOff,
  IconFileDownload,
  IconFileText,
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
import { toast } from "sonner";

import type { ComponentType, SVGProps } from "react";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReviewSource } from "@/stores/review-queue-store";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";
import type { FileMetadataReader } from "@/integrations/hydrus-api/queries/file-metadata-cache";

import {
  useDownloadFileIdUrl,
  useFullFileIdUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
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
import { resolveThumbnailCommand } from "@/components/thumbnail-gallery/thumbnail-action-definitions";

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
  managementActions: BoundFileManagementActions;
}

export interface BoundFileManagementActions {
  bind: (
    selectOperation: (
      file: FileManagementTarget,
    ) => FileManagementOperation | undefined,
  ) => FileAction;
}

// --- Navigation Actions ---

function useNavigationActions(fileId: number): Array<FileAction> {
  return [
    {
      id: "open-details-new-tab",
      label: "Open in new tab",
      icon: IconFileText,
      onClick: () => {
        window.open(`/file/${fileId}`, "_blank", "noopener,noreferrer");
      },
      href: `/file/${fileId}`,
      external: true,
    },
  ];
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

export function useBoundFileManagementActions(
  data: FileManagementTarget,
  reviewSource?: ReviewSource | Array<ReviewSource>,
  readMetadata: FileMetadataReader = getCachedSingleFileMetadata,
): BoundFileManagementActions {
  const actions = useFileManagementActions();
  const queryClient = useQueryClient();
  const pending = actions.isPending(data.file_id);
  return {
    bind: (selectOperation) => {
      const select = (
        file: FileManagementTarget | undefined,
      ): { operation: FileManagementOperation } | { reason: string } => {
        if (!file) return { reason: "The current file state is unavailable." };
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
          : !actions.canManage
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
          actions.run(current.operation, data.file_id, reviewSource);
        },
      };
    },
  };
}

// --- Page Actions ---

export function useFilePageActions({
  fileId,
  reviewSource,
}: {
  fileId: number;
  reviewSource?: ReviewSource | Array<ReviewSource>;
}): Array<FileAction> {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { mutateAsync: addToScratchpad } = useAddFilesToScratchpadMutation();
  const { data: api } = useApiVersionQuery();
  const { hasPermission, isFetched } = usePermissions();
  const pendingFilter = {
    mutationKey: ["addFilesToScratchpad"],
    predicate: (mutation: { state: { variables: unknown } }) =>
      mutationTargetsFile(mutation.state.variables, fileId),
  };
  const isPending = useIsMutating(pendingFilter) > 0;
  const reason =
    !isFetched || !hasPermission(Permission.MANAGE_PAGES)
      ? "No permission to manage Hydrus pages."
      : !api
        ? "Checking Hydrus API version."
        : api.version < MIN_CREATE_PAGE_CLIENT_API_VERSION
          ? "Adding files to scratchpad requires a newer Hydrus API."
          : undefined;
  const scratchpadHideSentFiles = useScratchpadHideSentFiles();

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
      return;
    } // The mutation's onError reports failure even after this menu unmounts.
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

  return [
    {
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
    },
  ];
}

// --- External Actions (Download/Open File/Thumbnail) ---

interface ExternalActionData {
  file_id: number;
  ext?: string;
  filetype_human?: string;
  mime: string;
}

interface UseExternalActionsOptions {
  includeThumbnail?: boolean;
}

function useExternalActions(
  data: ExternalActionData,
  options: UseExternalActionsOptions = {},
): Array<FileAction> {
  const { includeThumbnail = true } = options;

  const { url: fileUrl } = useFullFileIdUrl(data.file_id);
  const { url: thumbnailUrl } = useThumbnailUrl(data.file_id);
  const downloadUrl = useDownloadFileIdUrl(data.file_id);

  const mimeBasedIcon = data.mime.startsWith("image/")
    ? IconPhoto
    : data.mime.startsWith("video/")
      ? IconMovie
      : data.mime.startsWith("audio/")
        ? IconMusic
        : IconFileText;

  const actions: Array<FileAction> = [
    {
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
    {
      id: "open-new-tab",
      label: `Open ${data.ext || data.filetype_human}`,
      icon: mimeBasedIcon,
      onClick: () => {
        window.open(fileUrl, "_blank", "noopener,noreferrer");
      },
      href: fileUrl,
      external: true,
      overflowOnly: true,
    },
  ];

  if (includeThumbnail) {
    actions.push({
      id: "view-thumbnail",
      label: "Open thumbnail",
      icon: IconPhoto,
      onClick: () => {
        window.open(thumbnailUrl, "_blank", "noopener,noreferrer");
      },
      href: thumbnailUrl,
      external: true,
      overflowOnly: true,
    });
  }

  return actions;
}

// --- Loading Placeholder Actions ---

export function useFileOpeningActions(
  data: ExternalActionData,
  includeThumbnail = true,
): [FileActionsGroup, FileActionsGroup] {
  const navigation = useNavigationActions(data.file_id);
  const external = useExternalActions(data, { includeThumbnail });
  return [
    { id: "navigation", actions: navigation },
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

  if (includeOpen) {
    groups.push(openingGroups[0]);
  }

  // Skip management and external actions for permanently deleted files
  if (!isPermanentlyDeleted) {
    groups.push({
      id: "management",
      actions: [
        resolveThumbnailCommand(
          { item: data, runtime: { management: managementActions } },
          { type: "trash" },
        ),
        resolveThumbnailCommand(
          { item: data, runtime: { management: managementActions } },
          { type: "archive" },
        ),
      ],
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

  return { groups, managementActions };
}
