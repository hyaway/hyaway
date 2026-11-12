// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import type { ScratchpadAvailability } from "@/lib/file-scratchpad-operation";
import type { FileOperationCompletion } from "@/lib/file-operation-results";
import { resolveAddToScratchpad } from "@/lib/file-scratchpad-operation";
import {
  notifyFileOperationFailure,
  notifyFileOperationUnavailable,
} from "@/lib/file-operation-feedback";
import { Permission } from "@/integrations/hydrus-api/models";
import { useApiVersionQuery } from "@/integrations/hydrus-api/queries/access";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useAddFilesToScratchpadMutation } from "@/integrations/hydrus-api/queries/manage-pages";

export type ScratchpadCompletion =
  | { status: "succeeded"; pageKey: string }
  | Extract<FileOperationCompletion, { status: "failed" }>;
export type ScratchpadExecution =
  | Extract<ScratchpadAvailability, { status: "unavailable" }>
  | { status: "dispatched"; completion: Promise<ScratchpadCompletion> };

function targetsFile(variables: unknown, fileId: number) {
  if (typeof variables !== "object" || variables === null) return false;
  if ("file_id" in variables && variables.file_id === fileId) return true;
  return (
    "file_ids" in variables &&
    Array.isArray(variables.file_ids) &&
    variables.file_ids.includes(fileId)
  );
}

export function useFileScratchpadOperation() {
  const queryClient = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const canManagePages = isFetched
    ? hasPermission(Permission.MANAGE_PAGES)
    : undefined;
  const { data, isError } = useApiVersionQuery();
  const { mutateAsync: addToScratchpad } = useAddFilesToScratchpadMutation();
  const pendingMutations = useMutationState({
    filters: { mutationKey: ["addFilesToScratchpad"], status: "pending" },
    select: (mutation) => mutation.state.variables,
  });
  const isPending = useCallback(
    (fileId: number) =>
      pendingMutations.some((variables) => targetsFile(variables, fileId)),
    [pendingMutations],
  );
  const getAvailability = useCallback(
    (fileId: number) =>
      resolveAddToScratchpad(fileId, {
        canManagePages,
        apiVersion: data?.version,
        apiVersionFailed: isError,
        isPending:
          queryClient.isMutating({
            mutationKey: ["addFilesToScratchpad"],
            predicate: (mutation) =>
              targetsFile(mutation.state.variables, fileId),
          }) > 0,
      }),
    [canManagePages, data?.version, isError, queryClient],
  );
  const execute = useCallback(
    (fileId: number): ScratchpadExecution => {
      const availability = getAvailability(fileId);
      switch (availability.status) {
        case "unavailable":
          notifyFileOperationUnavailable(availability);
          return availability;
        case "ready":
          break;
        default:
          availability satisfies never;
          throw new Error("Unhandled scratchpad availability.");
      }
      const completion = (async (): Promise<ScratchpadCompletion> => {
        try {
          const pageKey = await addToScratchpad({ file_id: fileId });
          return { status: "succeeded", pageKey };
        } catch (error) {
          notifyFileOperationFailure("Could not add file to scratchpad", error);
          return { status: "failed", error };
        }
      })();
      return { status: "dispatched", completion };
    },
    [getAvailability, addToScratchpad],
  );
  return { getAvailability, execute, isPending };
}
