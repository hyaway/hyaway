// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import {
  FILE_MANAGEMENT_MUTATION_KEYS,
  useArchiveFilesMutation,
  useDeleteFilesMutation,
  useUnarchiveFilesMutation,
  useUndeleteFilesMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { Permission } from "@/integrations/hydrus-api/models";
import type { ReviewSource } from "@/stores/review-queue-store";
import type { FileManagementOperation } from "@/lib/file-management-operations";

const keys = Object.values(FILE_MANAGEMENT_MUTATION_KEYS).map(([key]) => key);

export function useFileManagementActions() {
  const client = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const canManage =
    isFetched && hasPermission(Permission.IMPORT_AND_DELETE_FILES);
  const { mutate: archive } = useArchiveFilesMutation();
  const { mutate: unarchive } = useUnarchiveFilesMutation();
  const { mutate: trash } = useDeleteFilesMutation();
  const { mutate: untrash } = useUndeleteFilesMutation();
  const pending = useMutationState({
    filters: {
      status: "pending",
      predicate: (mutation) =>
        keys.some((key) => mutation.options.mutationKey?.[0] === key),
    },
    select: (mutation) => mutation.state.variables,
  });
  const isPending = useCallback(
    (fileId: number) =>
      pending.some((variables) => mutationTargetsFile(variables, fileId)),
    [pending],
  );
  const isPendingNow = useCallback(
    (fileId: number) =>
      client.isMutating({
        predicate: (mutation) =>
          keys.some((key) => mutation.options.mutationKey?.[0] === key) &&
          mutationTargetsFile(mutation.state.variables, fileId),
      }) > 0,
    [client],
  );
  const run = useCallback(
    (
      operation: FileManagementOperation,
      fileId: number,
      source?: ReviewSource | Array<ReviewSource>,
    ) => {
      if (!canManage) {
        toast.error("No permission to archive or trash files.");
        return false;
      }
      if (isPendingNow(fileId)) {
        toast.error(
          "A file-management operation is already in progress for this file.",
        );
        return false;
      }
      switch (operation) {
        case "archive":
          archive({ file_id: fileId });
          break;
        case "unarchive":
          unarchive({ file_id: fileId });
          break;
        case "trash":
          trash({ file_id: fileId, reviewSource: source });
          break;
        case "untrash":
          untrash({ file_id: fileId });
          break;
        default:
          operation satisfies never;
          throw new Error("Unhandled file-management operation.");
      }
      return true;
    },
    [canManage, isPendingNow, archive, unarchive, trash, untrash],
  );
  return { run, isPending, isPendingNow, canManage };
}
