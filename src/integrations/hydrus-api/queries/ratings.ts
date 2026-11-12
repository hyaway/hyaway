// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setRating } from "../api-client";
import { Permission } from "../models";
import { useHasPermission } from "./access";
import { updateFileMetadataCaches } from "./file-metadata-cache";
import type { FileMetadata, RatingValue, SetRatingOptions } from "../models";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";
import { notifyFileOperationFailure } from "@/lib/file-operation-feedback";

export const useCanEditFileRatings = () =>
  useHasPermission(Permission.EDIT_FILE_RATINGS);

/** Returns the original metadata object when the rating is already current. */
const updateRating = (
  meta: FileMetadata,
  serviceKey: string,
  rating: RatingValue,
) => {
  if (meta.ratings?.[serviceKey] === rating) return meta;

  return {
    ...meta,
    ratings: {
      ...(meta.ratings ?? {}),
      [serviceKey]: rating,
    },
  };
};

/**
 * Helper to extract file IDs from SetRatingOptions for cache updates
 */
const getFileIdsFromOptions = (
  options: SetRatingOptions,
): Array<number> | undefined => {
  if ("file_ids" in options && options.file_ids) return options.file_ids;
  if ("file_id" in options && options.file_id) return [options.file_id];
  return undefined; // Can't update by hash easily
};

/**
 * Mutation to set a rating on a file
 *
 * @permission Requires: Edit Ratings (9)
 */
export const useSetRatingMutation = () => {
  const queryClient = useQueryClient();
  const readOnlyServiceKeys = useReadOnlyRatingServiceKeys();

  return useMutation({
    mutationFn: (options: SetRatingOptions) => {
      if (readOnlyServiceKeys.has(options.rating_service_key)) {
        throw new Error("The selected rating service is read-only.");
      }

      return setRating(options);
    },
    // Optimistic update: update cache immediately before server call
    onMutate: async (variables) => {
      if (readOnlyServiceKeys.has(variables.rating_service_key)) {
        return;
      }

      const fileIds = getFileIdsFromOptions(variables);
      if (!fileIds) return;

      // Cancel any outgoing refetches to avoid overwriting optimistic update
      for (const fileId of fileIds) {
        await queryClient.cancelQueries({
          queryKey: ["getSingleFileMetadata", fileId],
        });
      }

      const previous = new Map<
        number,
        {
          hadRatings: boolean;
          value: RatingValue | undefined;
        }
      >();
      updateFileMetadataCaches(queryClient, fileIds, (meta) => {
        const next = updateRating(
          meta,
          variables.rating_service_key,
          variables.rating,
        );
        if (next !== meta && !previous.has(meta.file_id)) {
          previous.set(meta.file_id, {
            hadRatings: meta.ratings !== undefined,
            value: meta.ratings?.[variables.rating_service_key],
          });
        }
        return next;
      });
      return { previous };
    },
    onError: (_error, variables, context) => {
      notifyFileOperationFailure("Could not set file rating", _error);
      if (!context?.previous) return;
      updateFileMetadataCaches(
        queryClient,
        [...context.previous.keys()],
        (meta) => {
          const previous = context.previous.get(meta.file_id);
          if (
            !previous ||
            meta.ratings?.[variables.rating_service_key] !== variables.rating
          ) {
            return meta;
          }
          const ratings = { ...meta.ratings };
          if (previous.value === undefined)
            delete ratings[variables.rating_service_key];
          else ratings[variables.rating_service_key] = previous.value;
          return {
            ...meta,
            ratings:
              !previous.hadRatings && Object.keys(ratings).length === 0
                ? undefined
                : ratings,
          };
        },
      );
    },
    mutationKey: ["setRating"],
  });
};
