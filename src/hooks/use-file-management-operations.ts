// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type {
  FileManagementOperation,
  FileManagementTarget,
  FileManagementUnavailableReason,
} from "@/lib/file-management-operations";
import type {
  FileOperationCompletion,
  FileOperationExecution,
} from "@/lib/file-operation-results";
import type { ReviewSource } from "@/stores/review-queue-store";
import { resolveFileManagementOperation } from "@/lib/file-management-operations";
import {
  notifyFileOperationFailure,
  notifyFileOperationUnavailable,
} from "@/lib/file-operation-feedback";
import { Permission } from "@/integrations/hydrus-api/models";
import {
  FILE_MANAGEMENT_MUTATION_KEYS,
  useArchiveFilesMutation,
  useDeleteFilesMutation,
  useUnarchiveFilesMutation,
  useUndeleteFilesMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";

export type FileManagementCompletion = FileOperationCompletion;
export type FileManagementExecution =
  FileOperationExecution<FileManagementUnavailableReason>;

const FAILURE_MESSAGES: Record<FileManagementOperation, string> = {
  archive: "Could not archive file",
  unarchive: "Could not unarchive file",
  trash: "Could not trash file",
  untrash: "Could not restore file from trash",
};

const MANAGEMENT_MUTATION_ROOTS = Object.values(
  FILE_MANAGEMENT_MUTATION_KEYS,
).map(([root]) => root);

function isManagementMutation(key: ReadonlyArray<unknown> | undefined) {
  return MANAGEMENT_MUTATION_ROOTS.some((root) => key?.[0] === root);
}

function targetsFile(variables: unknown, fileId: number) {
  if (typeof variables !== "object" || variables === null) return false;
  if ("file_id" in variables && variables.file_id === fileId) return true;
  return (
    "file_ids" in variables &&
    Array.isArray(variables.file_ids) &&
    variables.file_ids.includes(fileId)
  );
}

export type FileManagementMetadataReader = (
  queryClient: QueryClient,
  fileId: number,
) => FileManagementTarget | undefined;

export function useFileManagementOperations(
  readMetadata: FileManagementMetadataReader,
) {
  const { hasPermission, isFetched } = usePermissions();
  const canManageFiles = isFetched
    ? hasPermission(Permission.IMPORT_AND_DELETE_FILES)
    : undefined;
  const { mutateAsync: archive } = useArchiveFilesMutation();
  const { mutateAsync: unarchive } = useUnarchiveFilesMutation();
  const { mutateAsync: trash } = useDeleteFilesMutation();
  const { mutateAsync: untrash } = useUndeleteFilesMutation();
  const queryClient = useQueryClient();
  const pendingMutations = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) =>
        isManagementMutation(mutation.options.mutationKey),
    },
    select: (mutation) => ({
      key: mutation.options.mutationKey?.[0],
      variables: mutation.state.variables,
    }),
  });

  const getAvailability = useCallback(
    (operation: FileManagementOperation, fileId: number) => {
      const metadata = readMetadata(queryClient, fileId);
      if (metadata !== undefined && metadata.file_id !== fileId) {
        throw new Error(
          "Management metadata reader returned a different file.",
        );
      }
      return resolveFileManagementOperation(
        operation,
        metadata ?? { file_id: fileId },
        {
          canManageFiles,
          isPending:
            queryClient.isMutating({
              predicate: (mutation) =>
                isManagementMutation(mutation.options.mutationKey) &&
                targetsFile(mutation.state.variables, fileId),
            }) > 0,
        },
      );
    },
    [canManageFiles, queryClient, readMetadata],
  );

  const execute = useCallback(
    (
      operation: FileManagementOperation,
      fileId: number,
      source?: ReviewSource | Array<ReviewSource>,
    ): FileManagementExecution => {
      const availability = getAvailability(operation, fileId);
      switch (availability.status) {
        case "unavailable":
          notifyFileOperationUnavailable(availability);
          return availability;
        case "unchanged":
          return availability;
        case "ready":
          break;
        default:
          availability satisfies never;
          throw new Error("Unhandled file-management availability.");
      }

      const completion = (async (): Promise<FileManagementCompletion> => {
        try {
          const mutations = {
            archive: () => archive({ file_id: fileId }),
            unarchive: () => unarchive({ file_id: fileId }),
            trash: () => trash({ file_id: fileId, reviewSource: source }),
            untrash: () => untrash({ file_id: fileId }),
          } satisfies Record<FileManagementOperation, () => Promise<void>>;
          await mutations[operation]();
          return { status: "succeeded" };
        } catch (error) {
          notifyFileOperationFailure(FAILURE_MESSAGES[operation], error);
          return { status: "failed", error };
        }
      })();
      return { status: "dispatched", completion };
    },
    [archive, unarchive, trash, untrash, getAvailability],
  );

  const isPending = useCallback(
    (operation: FileManagementOperation, fileId: number) =>
      pendingMutations.some(
        (mutation) =>
          mutation.key === FILE_MANAGEMENT_MUTATION_KEYS[operation][0] &&
          targetsFile(mutation.variables, fileId),
      ),
    [pendingMutations],
  );

  return { getAvailability, execute, isPending };
}
