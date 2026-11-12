// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type { FileTagUpdate } from "@/integrations/hydrus-api/models";
import type { FileOperationCompletion } from "@/lib/file-operation-results";
import type {
  FileTagBatchExecutor,
  FileTagChange,
  FileTagOperation,
  FileTagServices,
  FileTagTarget,
} from "@/lib/file-tag-operations";
import { resolveFileTagOperation } from "@/lib/file-tag-operations";
import {
  notifyFileOperationFailure,
  notifyFileOperationUnavailable,
} from "@/lib/file-operation-feedback";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useGetServicesQuery } from "@/integrations/hydrus-api/queries/services";
import { useUpdateFileTagsMutation } from "@/integrations/hydrus-api/queries/tags";

export type FileTagMetadataReader = (
  client: QueryClient,
  fileId: number,
) => FileTagTarget | undefined;

function matchesTarget(
  variables: unknown,
  operation: FileTagOperation,
  fileId: number,
) {
  if (typeof variables !== "object" || variables === null) return false;
  const matchesFile =
    ("file_id" in variables && variables.file_id === fileId) ||
    ("file_ids" in variables &&
      Array.isArray(variables.file_ids) &&
      variables.file_ids.includes(fileId));
  if (
    !matchesFile ||
    !("changes" in variables) ||
    !Array.isArray(variables.changes)
  )
    return false;
  return variables.changes.some(
    (change: unknown) =>
      typeof change === "object" &&
      change !== null &&
      "serviceKey" in change &&
      change.serviceKey === operation.serviceKey &&
      "tag" in change &&
      change.tag === operation.tag,
  );
}

export function useFileTagOperations(readMetadata: FileTagMetadataReader) {
  const queryClient = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const canEditTags = isFetched
    ? hasPermission(Permission.EDIT_FILE_TAGS)
    : undefined;
  const { data, status } = useGetServicesQuery();
  const { mutateAsync: updateTags } = useUpdateFileTagsMutation();
  const pendingMutations = useMutationState({
    filters: { mutationKey: ["updateFileTags"], status: "pending" },
    select: (mutation) => mutation.state.variables,
  });
  const getAvailability = useCallback(
    (operation: FileTagOperation, fileId: number) => {
      const metadata = readMetadata(queryClient, fileId);
      if (metadata !== undefined && metadata.file_id !== fileId) {
        throw new Error("Tag metadata reader returned a different file.");
      }
      const services: FileTagServices =
        status === "success" ? { status, byKey: data.services } : { status };
      return resolveFileTagOperation(
        operation,
        metadata ?? { file_id: fileId },
        {
          canEditTags,
          services,
          isPending:
            queryClient.isMutating({
              mutationKey: ["updateFileTags"],
              predicate: (mutation) =>
                matchesTarget(mutation.state.variables, operation, fileId),
            }) > 0,
        },
      );
    },
    [canEditTags, status, data, readMetadata, queryClient],
  );
  const getBatchAvailability = useCallback(
    (operations: ReadonlyArray<FileTagOperation>, fileId: number) => {
      const changes: Array<FileTagChange> = [];
      const updates: Array<FileTagUpdate> = [];
      const seen = new Map<string, Set<string>>();
      for (const operation of operations) {
        const tags = seen.get(operation.serviceKey) ?? new Set<string>();
        if (tags.has(operation.tag))
          return {
            status: "unavailable" as const,
            reason: "duplicate-tag" as const,
            message:
              "A tag batch must not edit the same service and tag more than once.",
          };
        tags.add(operation.tag);
        seen.set(operation.serviceKey, tags);
        const result = getAvailability(operation, fileId);
        switch (result.status) {
          case "unavailable":
            return result;
          case "unchanged":
            break;
          case "ready":
            changes.push({ operation, previousHasTag: result.previousHasTag });
            updates.push({
              serviceKey: operation.serviceKey,
              tag: operation.tag,
              action: result.action,
            });
            break;
          default:
            result satisfies never;
            throw new Error("Unhandled tag availability.");
        }
      }
      return changes.length === 0
        ? { status: "unchanged" as const }
        : { status: "ready" as const, changes, updates };
    },
    [getAvailability],
  );
  const executeBatch = useCallback<FileTagBatchExecutor>(
    (operations, fileId) => {
      const result = getBatchAvailability(operations, fileId);
      switch (result.status) {
        case "unavailable":
          notifyFileOperationUnavailable(result);
          return result;
        case "unchanged":
          return result;
        case "ready":
          break;
        default:
          result satisfies never;
          throw new Error("Unhandled tag batch availability.");
      }
      const completion = (async (): Promise<FileOperationCompletion> => {
        try {
          await updateTags({ file_id: fileId, changes: result.updates });
          return { status: "succeeded" };
        } catch (error) {
          notifyFileOperationFailure("Could not update file tags", error);
          return { status: "failed", error };
        }
      })();
      return { status: "dispatched", changes: result.changes, completion };
    },
    [getBatchAvailability, updateTags],
  );
  const execute = useCallback(
    (operation: FileTagOperation, fileId: number) =>
      executeBatch([operation], fileId),
    [executeBatch],
  );
  const isPending = useCallback(
    (operation: FileTagOperation, fileId: number) =>
      pendingMutations.some((variables) =>
        matchesTarget(variables, operation, fileId),
      ),
    [pendingMutations],
  );
  return {
    getAvailability,
    getBatchAvailability,
    execute,
    executeBatch,
    isPending,
  };
}
