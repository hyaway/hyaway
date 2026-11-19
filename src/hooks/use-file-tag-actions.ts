// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ContentUpdateAction,
  Permission,
} from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import {
  getTagActionStateChange,
  useUpdateFileTagsMutation,
} from "@/integrations/hydrus-api/queries/tags";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import type { FileMetadataReader } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type { TagOperation } from "@/lib/file-tag-operations";

function matchesService(
  variables: unknown,
  serviceKey: string,
  fileId: number,
) {
  if (
    !mutationTargetsFile(variables, fileId) ||
    typeof variables !== "object" ||
    variables === null ||
    !("changes" in variables) ||
    !Array.isArray(variables.changes)
  )
    return false;
  return variables.changes.some(
    (change: unknown) =>
      typeof change === "object" &&
      change !== null &&
      "serviceKey" in change &&
      change.serviceKey === serviceKey,
  );
}

export function useFileTagActions(
  readMetadata: FileMetadataReader = getCachedSingleFileMetadata,
  servicesEnabled = true,
) {
  const client = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const { localTagServicesByKey } = useLocalTagServices(servicesEnabled);
  const { mutate } = useUpdateFileTagsMutation();
  const pending = useMutationState({
    filters: { mutationKey: ["updateFileTags"], status: "pending" },
    select: (mutation) => mutation.state.variables,
  });
  const isPending = useCallback(
    (serviceKey: string, fileId: number) =>
      pending.some((variables) =>
        matchesService(variables, serviceKey, fileId),
      ),
    [pending],
  );
  const isPendingNow = useCallback(
    (serviceKey: string, fileId: number) =>
      client.isMutating({
        mutationKey: ["updateFileTags"],
        predicate: (mutation) =>
          matchesService(mutation.state.variables, serviceKey, fileId),
      }) > 0,
    [client],
  );
  const getError = useCallback(
    (operation: TagOperation, fileId: number) => {
      if (!isFetched || !hasPermission(Permission.EDIT_FILE_TAGS))
        return "No permission to edit file tags.";
      if (!localTagServicesByKey.has(operation.serviceKey))
        return "The selected local tag domain is unavailable.";
      if (!operation.tag.trim()) return "Enter a tag.";
      if (isPendingNow(operation.serviceKey, fileId))
        return "A tag operation is already in progress for this file and domain.";
      return undefined;
    },
    [isFetched, hasPermission, localTagServicesByKey, isPendingNow],
  );
  const updateTag = useCallback(
    (operation: TagOperation, fileId: number) => {
      const error = getError(operation, fileId);
      if (error) {
        toast.error(error);
        return;
      }
      let contentAction: ContentUpdateAction.ADD | ContentUpdateAction.DELETE;
      switch (operation.type) {
        case "add":
          contentAction = ContentUpdateAction.ADD;
          break;
        case "remove":
          contentAction = ContentUpdateAction.DELETE;
          break;
        default:
          operation.type satisfies never;
          throw new Error("Unhandled tag operation.");
      }
      const metadata = readMetadata(client, fileId);
      if (
        metadata?.tags?.[operation.serviceKey] &&
        !getTagActionStateChange(
          metadata,
          operation.serviceKey,
          operation.tag,
          contentAction,
        ).changed
      )
        return;
      mutate({
        file_id: fileId,
        changes: [
          {
            serviceKey: operation.serviceKey,
            tag: operation.tag,
            action: contentAction,
          },
        ],
      });
    },
    [getError, readMetadata, client, mutate],
  );
  const getServiceName = useCallback(
    (key: string) => localTagServicesByKey.get(key)?.name,
    [localTagServicesByKey],
  );
  return {
    updateTag,
    isPending,
    isPendingNow,
    getError,
    getServiceName,
  };
}
