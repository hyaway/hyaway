// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { RatingOperation } from "@/lib/file-rating-operations";
import type { FileMetadataReader } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { getRatingChange } from "@/lib/file-rating-operations";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useSetRatingMutation } from "@/integrations/hydrus-api/queries/ratings";
import { useGetServicesQuery } from "@/integrations/hydrus-api/queries/services";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { Permission, isRatingService } from "@/integrations/hydrus-api/models";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";

function matchesRating(variables: unknown, serviceKey: string, fileId: number) {
  return (
    mutationTargetsFile(variables, fileId) &&
    typeof variables === "object" &&
    variables !== null &&
    "rating_service_key" in variables &&
    variables.rating_service_key === serviceKey
  );
}

export function useFileRatingActions(
  readMetadata: FileMetadataReader = getCachedSingleFileMetadata,
  servicesEnabled = true,
) {
  const client = useQueryClient();
  const { hasPermission, isFetched } = usePermissions();
  const { data: services } = useGetServicesQuery(servicesEnabled);
  const readOnly = useReadOnlyRatingServiceKeys();
  const { mutate } = useSetRatingMutation();
  const pending = useMutationState({
    filters: { mutationKey: ["setRating"], status: "pending" },
    select: (mutation) => mutation.state.variables,
  });
  const isPending = useCallback(
    (serviceKey: string, fileId: number) =>
      pending.some((variables) => matchesRating(variables, serviceKey, fileId)),
    [pending],
  );
  const isPendingNow = useCallback(
    (serviceKey: string, fileId: number) =>
      client.isMutating({
        mutationKey: ["setRating"],
        predicate: (mutation) =>
          matchesRating(mutation.state.variables, serviceKey, fileId),
      }) > 0,
    [client],
  );
  const prepare = useCallback(
    (operation: RatingOperation, fileId: number) => {
      if (!isFetched || !hasPermission(Permission.EDIT_FILE_RATINGS))
        return { error: "No permission to edit file ratings." };
      const service = services?.services[operation.serviceKey];
      if (!service || !isRatingService(service))
        return { error: "The selected rating service is unavailable." };
      if (readOnly.has(operation.serviceKey))
        return { error: "The selected rating service is read-only." };
      if (isPendingNow(operation.serviceKey, fileId))
        return {
          error:
            "A rating operation is already in progress for this file and service.",
        };
      return getRatingChange(
        operation,
        readMetadata(client, fileId)?.ratings,
        service,
      );
    },
    [
      isFetched,
      hasPermission,
      services,
      readOnly,
      client,
      readMetadata,
      isPendingNow,
    ],
  );
  const getError = useCallback(
    (operation: RatingOperation, fileId: number) => {
      const change = prepare(operation, fileId);
      return "error" in change ? change.error : undefined;
    },
    [prepare],
  );
  const setRating = useCallback(
    (operation: RatingOperation, fileId: number) => {
      const change = prepare(operation, fileId);
      if ("error" in change) {
        toast.error(change.error);
        return;
      }
      if (
        change.previousValue !== undefined &&
        change.value === change.previousValue
      )
        return;
      mutate({
        file_id: fileId,
        rating_service_key: operation.serviceKey,
        rating: change.value,
      });
      return change;
    },
    [prepare, mutate],
  );
  const getServiceName = useCallback(
    (key: string) => services?.services[key]?.name,
    [services],
  );
  const getService = useCallback(
    (key: string) => {
      const service = services?.services[key];
      return service && isRatingService(service) ? service : undefined;
    },
    [services],
  );
  const toggleRating = useCallback(
    (operation: RatingOperation, fileId: number) => {
      if (operation.type === "adjust") return setRating(operation, fileId);
      const ratings = readMetadata(client, fileId)?.ratings;
      if (ratings === undefined) {
        toast.error("Load the current rating before toggling it.");
        return;
      }
      return setRating(
        {
          ...operation,
          value:
            ratings[operation.serviceKey] === operation.value
              ? null
              : operation.value,
        },
        fileId,
      );
    },
    [setRating, readMetadata, client],
  );
  return {
    setRating,
    toggleRating,
    isPending,
    isPendingNow,
    getError,
    getServiceName,
    getService,
  };
}
