// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useMutationState, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  RatingExecution,
  RatingOperation,
  RatingServices,
  RatingTarget,
} from "@/lib/file-rating-operations";
import type { FileOperationCompletion } from "@/lib/file-operation-results";
import { resolveRatingOperation } from "@/lib/file-rating-operations";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { useSetRatingMutation } from "@/integrations/hydrus-api/queries/ratings";
import { useGetServicesQuery } from "@/integrations/hydrus-api/queries/services";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";

function matchesRatingTarget(
  variables: unknown,
  serviceKey: string,
  fileId: number,
) {
  if (typeof variables !== "object" || variables === null) return false;
  if (
    !("rating_service_key" in variables) ||
    variables.rating_service_key !== serviceKey
  ) {
    return false;
  }
  if ("file_id" in variables && variables.file_id === fileId) return true;
  return (
    "file_ids" in variables &&
    Array.isArray(variables.file_ids) &&
    variables.file_ids.includes(fileId)
  );
}

export function useFileRatingOperations() {
  const { hasPermission, isFetched } = usePermissions();
  const canEditRatings = isFetched
    ? hasPermission(Permission.EDIT_FILE_RATINGS)
    : undefined;
  const { data: servicesData, status: servicesStatus } = useGetServicesQuery();
  const readOnlyServiceKeys = useReadOnlyRatingServiceKeys();
  const { mutateAsync: setRating } = useSetRatingMutation();
  const queryClient = useQueryClient();
  const pendingMutations = useMutationState({
    filters: { mutationKey: ["setRating"], status: "pending" },
    select: (mutation) => mutation.state.variables,
  });
  const isPending = useCallback(
    (serviceKey: string, fileId: number) =>
      pendingMutations.some((variables) =>
        matchesRatingTarget(variables, serviceKey, fileId),
      ),
    [pendingMutations],
  );

  const resolve = useCallback(
    (operation: RatingOperation, target: RatingTarget, pending: boolean) => {
      const services: RatingServices =
        servicesStatus === "success"
          ? { status: servicesStatus, byKey: servicesData.services }
          : { status: servicesStatus };
      return resolveRatingOperation(operation, target, {
        canEditRatings,
        services,
        readOnlyServiceKeys,
        isPending: pending,
      });
    },
    [canEditRatings, servicesStatus, servicesData, readOnlyServiceKeys],
  );

  const getAvailability = useCallback(
    (operation: RatingOperation, target: RatingTarget) =>
      resolve(
        operation,
        target,
        queryClient.isMutating({
          mutationKey: ["setRating"],
          predicate: (mutation) =>
            matchesRatingTarget(
              mutation.state.variables,
              operation.serviceKey,
              target.file_id,
            ),
        }) > 0,
      ),
    [resolve, queryClient],
  );

  const execute = useCallback(
    (operation: RatingOperation, target: RatingTarget): RatingExecution => {
      const availability = getAvailability(operation, target);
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
          throw new Error("Unhandled rating availability.");
      }

      const completion = (async (): Promise<FileOperationCompletion> => {
        try {
          await setRating({
            file_id: target.file_id,
            rating_service_key: operation.serviceKey,
            rating: availability.value,
          });
          return { status: "succeeded" };
        } catch (error) {
          toast.error("Could not set file rating", {
            description: error instanceof Error ? error.message : String(error),
          });
          return { status: "failed", error };
        }
      })();
      return {
        status: "dispatched",
        previousValue: availability.previousValue,
        completion,
      };
    },
    [getAvailability, setRating],
  );

  return { getAvailability, execute, isPending };
}
