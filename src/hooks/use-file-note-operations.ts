// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type {
  FileNoteExecution,
  FileNoteOperation,
  FileNoteTarget,
} from "@/lib/file-note-operations";
import type { FileOperationCompletion } from "@/lib/file-operation-results";
import {
  getFileNoteOperationNames,
  resolveFileNoteOperation,
} from "@/lib/file-note-operations";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import {
  FILE_NOTE_MUTATION_KEYS,
  useDeleteFileNotesMutation,
  useSaveFileNoteMutation,
} from "@/integrations/hydrus-api/queries/notes";

export type FileNoteMetadataReader = (
  client: QueryClient,
  fileId: number,
) => FileNoteTarget | undefined;
const MUTATION_ROOTS = Object.values(FILE_NOTE_MUTATION_KEYS).map(
  ([root]) => root,
);
function isNoteMutation(key: ReadonlyArray<unknown> | undefined) {
  return MUTATION_ROOTS.some((root) => key?.[0] === root);
}
function matchesTarget(
  variables: unknown,
  names: ReadonlyArray<string>,
  fileId: number,
) {
  if (
    typeof variables !== "object" ||
    variables === null ||
    !("file_id" in variables) ||
    variables.file_id !== fileId
  )
    return false;
  return names.some(
    (name) =>
      ("name" in variables && variables.name === name) ||
      ("previous_name" in variables && variables.previous_name === name) ||
      ("note_names" in variables &&
        Array.isArray(variables.note_names) &&
        variables.note_names.includes(name)),
  );
}

export function useFileNoteOperations(readMetadata: FileNoteMetadataReader) {
  const queryClient = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const canEditNotes = isFetched
    ? hasPermission(Permission.EDIT_FILE_NOTES)
    : undefined;
  const { mutateAsync: save } = useSaveFileNoteMutation();
  const { mutateAsync: remove } = useDeleteFileNotesMutation();
  const pendingMutations = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) => isNoteMutation(mutation.options.mutationKey),
    },
    select: (mutation) => mutation.state.variables,
  });
  const getAvailability = useCallback(
    (operation: FileNoteOperation, fileId: number) => {
      const metadata = readMetadata(queryClient, fileId);
      if (metadata !== undefined && metadata.file_id !== fileId) {
        throw new Error("Note metadata reader returned a different file.");
      }
      const names = getFileNoteOperationNames(operation);
      return resolveFileNoteOperation(operation, fileId, metadata, {
        canEditNotes,
        isPending:
          queryClient.isMutating({
            predicate: (mutation) =>
              isNoteMutation(mutation.options.mutationKey) &&
              matchesTarget(mutation.state.variables, names, fileId),
          }) > 0,
      });
    },
    [canEditNotes, readMetadata, queryClient],
  );
  const execute = useCallback(
    (operation: FileNoteOperation, fileId: number): FileNoteExecution => {
      const result = getAvailability(operation, fileId);
      switch (result.status) {
        case "unavailable":
        case "unchanged":
          return result;
        case "ready":
          break;
        default:
          result satisfies never;
          throw new Error("Unhandled note availability.");
      }
      const completion = (async (): Promise<FileOperationCompletion> => {
        try {
          switch (result.operation.type) {
            case "save":
              await save({
                file_id: fileId,
                name: result.operation.name,
                content: result.operation.content,
                previous_name: result.operation.previousName,
              });
              break;
            case "delete":
              await remove({
                file_id: fileId,
                note_names: [result.operation.name],
              });
              break;
            default:
              result.operation satisfies never;
              throw new Error("Unhandled file note operation.");
          }
          return { status: "succeeded" };
        } catch (error) {
          return { status: "failed", error };
        }
      })();
      return { status: "dispatched", completion };
    },
    [getAvailability, save, remove],
  );
  const isPending = useCallback(
    (operation: FileNoteOperation, fileId: number) => {
      const names = getFileNoteOperationNames(operation);
      return pendingMutations.some((variables) =>
        matchesTarget(variables, names, fileId),
      );
    },
    [pendingMutations],
  );
  return { getAvailability, execute, isPending };
}
