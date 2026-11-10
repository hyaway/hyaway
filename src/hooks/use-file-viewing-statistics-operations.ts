// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type {
  FileViewingStatisticsOperation,
  FileViewingStatisticsTarget,
  FileViewingStatisticsUnavailableReason,
} from "@/lib/file-viewing-statistics-operations";
import type {
  FileOperationCompletion,
  FileOperationExecution,
} from "@/lib/file-operation-results";
import { resolveFileViewingStatisticsOperation } from "@/lib/file-viewing-statistics-operations";
import {
  notifyFileOperationFailure,
  notifyFileOperationUnavailable,
} from "@/lib/file-operation-feedback";
import { Permission } from "@/integrations/hydrus-api/models";
import {
  FILE_VIEWING_STATISTICS_MUTATION_KEYS,
  useClearFileViewsMutation,
  useClearFileViewtimeMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";

export type FileViewingStatisticsMetadataReader = (
  queryClient: QueryClient,
  fileId: number,
) => FileViewingStatisticsTarget | undefined;

export type FileViewingStatisticsExecution =
  FileOperationExecution<FileViewingStatisticsUnavailableReason>;

const MUTATION_ROOTS = Object.values(FILE_VIEWING_STATISTICS_MUTATION_KEYS).map(
  ([root]) => root,
);
const FAILURE_MESSAGES: Record<FileViewingStatisticsOperation, string> = {
  clearViews: "Could not clear file views",
  clearViewtime: "Could not clear file viewtime",
};

function isViewingStatisticsMutation(key: ReadonlyArray<unknown> | undefined) {
  return MUTATION_ROOTS.some((root) => key?.[0] === root);
}

function targetsFile(variables: unknown, fileId: number) {
  return (
    typeof variables === "object" &&
    variables !== null &&
    "fileId" in variables &&
    variables.fileId === fileId
  );
}

export function useFileViewingStatisticsOperations(
  readMetadata: FileViewingStatisticsMetadataReader,
) {
  const { hasPermission, isFetched } = usePermissions();
  const canEditTimes = isFetched
    ? hasPermission(Permission.EDIT_FILE_TIMES)
    : undefined;
  const { mutateAsync: clearViews } = useClearFileViewsMutation();
  const { mutateAsync: clearViewtime } = useClearFileViewtimeMutation();
  const queryClient = useQueryClient();
  const pendingMutations = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) =>
        isViewingStatisticsMutation(mutation.options.mutationKey),
    },
    select: (mutation) => ({
      key: mutation.options.mutationKey?.[0],
      variables: mutation.state.variables,
    }),
  });
  const getAvailability = useCallback(
    (operation: FileViewingStatisticsOperation, fileId: number) => {
      const metadata = readMetadata(queryClient, fileId);
      if (metadata !== undefined && metadata.file_id !== fileId) {
        throw new Error(
          "Viewing-statistics metadata reader returned a different file.",
        );
      }
      return resolveFileViewingStatisticsOperation(
        operation,
        metadata ?? { file_id: fileId },
        {
          canEditTimes,
          isPending:
            queryClient.isMutating({
              predicate: (mutation) =>
                isViewingStatisticsMutation(mutation.options.mutationKey) &&
                targetsFile(mutation.state.variables, fileId),
            }) > 0,
        },
      );
    },
    [canEditTimes, queryClient, readMetadata],
  );
  const execute = useCallback(
    (
      operation: FileViewingStatisticsOperation,
      fileId: number,
    ): FileViewingStatisticsExecution => {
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
          throw new Error("Unhandled viewing-statistics availability.");
      }
      const completion = (async (): Promise<FileOperationCompletion> => {
        try {
          switch (operation) {
            case "clearViews":
              await clearViews({
                fileId,
                currentViewtime: availability.viewtime,
              });
              break;
            case "clearViewtime":
              await clearViewtime({ fileId, currentViews: availability.views });
              break;
            default:
              operation satisfies never;
              throw new Error("Unhandled viewing-statistics operation.");
          }
          return { status: "succeeded" };
        } catch (error) {
          notifyFileOperationFailure(FAILURE_MESSAGES[operation], error);
          return { status: "failed", error };
        }
      })();
      return { status: "dispatched", completion };
    },
    [getAvailability, clearViews, clearViewtime],
  );
  const isPending = useCallback(
    (operation: FileViewingStatisticsOperation, fileId: number) =>
      pendingMutations.some(
        (mutation) =>
          mutation.key ===
            FILE_VIEWING_STATISTICS_MUTATION_KEYS[operation][0] &&
          targetsFile(mutation.variables, fileId),
      ),
    [pendingMutations],
  );
  return { getAvailability, execute, isPending };
}
