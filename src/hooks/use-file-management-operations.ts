// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import type {
  FileManagementAvailability,
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";
import type { ReviewSource } from "@/stores/review-queue-store";
import { resolveFileManagementOperation } from "@/lib/file-management-operations";
import { Permission } from "@/integrations/hydrus-api/models";
import {
  useArchiveFilesMutation,
  useDeleteFilesMutation,
  useUnarchiveFilesMutation,
  useUndeleteFilesMutation,
} from "@/integrations/hydrus-api/queries/manage-files";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";

export type FileManagementCompletion =
  { status: "succeeded" } | { status: "failed"; error: unknown };

export type FileManagementExecution =
  | Exclude<FileManagementAvailability, { status: "ready" }>
  | { status: "dispatched"; completion: Promise<FileManagementCompletion> };

const FAILURE_MESSAGES: Record<FileManagementOperation, string> = {
  archive: "Could not archive file",
  unarchive: "Could not unarchive file",
  trash: "Could not trash file",
  untrash: "Could not restore file from trash",
};

export function useFileManagementOperations() {
  const { hasPermission, isFetched } = usePermissions();
  const canManageFiles = isFetched
    ? hasPermission(Permission.IMPORT_AND_DELETE_FILES)
    : undefined;
  const { mutateAsync: archive } = useArchiveFilesMutation();
  const { mutateAsync: unarchive } = useUnarchiveFilesMutation();
  const { mutateAsync: trash } = useDeleteFilesMutation();
  const { mutateAsync: untrash } = useUndeleteFilesMutation();
  const [pendingOperations, setPendingOperations] = useState(
    () => new Map<number, FileManagementOperation>(),
  );
  const pendingRef = useRef(pendingOperations);

  const setPending = useCallback(
    (fileId: number, operation: FileManagementOperation | undefined) => {
      const next = new Map(pendingRef.current);
      if (operation) next.set(fileId, operation);
      else next.delete(fileId);
      pendingRef.current = next;
      setPendingOperations(next);
    },
    [],
  );

  const getAvailability = useCallback(
    (operation: FileManagementOperation, target: FileManagementTarget) =>
      resolveFileManagementOperation(operation, target, {
        canManageFiles,
        isPending: pendingOperations.has(target.file_id),
      }),
    [canManageFiles, pendingOperations],
  );

  const execute = useCallback(
    (
      operation: FileManagementOperation,
      target: FileManagementTarget,
      source?: ReviewSource | Array<ReviewSource>,
    ): FileManagementExecution => {
      // Check the live set too: two events can arrive before React re-renders.
      const availability = resolveFileManagementOperation(operation, target, {
        canManageFiles,
        isPending: pendingRef.current.has(target.file_id),
      });
      switch (availability.status) {
        case "unavailable":
          toast.error(availability.message);
          return availability;
        case "unchanged":
          return availability;
        case "ready":
          break;
        default:
          availability satisfies never;
          throw new Error("Unhandled file-management availability.");
      }

      setPending(target.file_id, operation);
      const completion = (async (): Promise<FileManagementCompletion> => {
        try {
          const mutations = {
            archive: () => archive({ file_id: target.file_id }),
            unarchive: () => unarchive({ file_id: target.file_id }),
            trash: () =>
              trash({ file_id: target.file_id, reviewSource: source }),
            untrash: () => untrash({ file_id: target.file_id }),
          } satisfies Record<FileManagementOperation, () => Promise<void>>;
          await mutations[operation]();
          return { status: "succeeded" };
        } catch (error) {
          toast.error(FAILURE_MESSAGES[operation], {
            description: error instanceof Error ? error.message : String(error),
          });
          return { status: "failed", error };
        } finally {
          setPending(target.file_id, undefined);
        }
      })();
      return { status: "dispatched", completion };
    },
    [archive, unarchive, trash, untrash, canManageFiles, setPending],
  );

  const isPending = useCallback(
    (operation: FileManagementOperation, fileId: number) =>
      pendingOperations.get(fileId) === operation,
    [pendingOperations],
  );

  return { getAvailability, execute, isPending };
}
