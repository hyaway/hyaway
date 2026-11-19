// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ServiceType } from "@/integrations/hydrus-api/models";
import type {
  FileMetadata,
  RatingServiceInfo,
  RatingValue,
} from "@/integrations/hydrus-api/models";

export type RatingOperation =
  | { type: "set"; serviceKey: string; value: RatingValue }
  | { type: "adjust"; serviceKey: string; delta: 1 | -1 };
export type RatingOperationDraft =
  | { type: "set"; serviceKey?: string; value?: RatingValue }
  | { type: "adjust"; serviceKey?: string; delta?: 1 | -1 };

export function getConfiguredRatingOperation(
  draft: RatingOperationDraft | undefined,
): RatingOperation | { error: string } {
  if (!draft?.serviceKey) return { error: "Choose a rating service." };
  switch (draft.type) {
    case "set":
      if (draft.value === undefined) return { error: "Choose a rating value." };
      return { type: "set", serviceKey: draft.serviceKey, value: draft.value };
    case "adjust":
      if (draft.delta !== 1 && draft.delta !== -1)
        return { error: "Choose an increment or decrement." };
      return {
        type: "adjust",
        serviceKey: draft.serviceKey,
        delta: draft.delta,
      };
    default:
      draft satisfies never;
      throw new Error("Unhandled configured rating operation.");
  }
}
export type RatingTarget = Pick<FileMetadata, "file_id" | "ratings">;
export type RatingChange = {
  value: RatingValue;
  previousValue: RatingValue | undefined;
};
export type RatingExecutor = (
  operation: RatingOperation,
  fileId: number,
) => RatingChange | undefined;

export function isValidRatingValue(
  service: RatingServiceInfo,
  value: RatingValue,
): boolean {
  switch (service.type) {
    case ServiceType.RATING_LIKE:
      return value === null || typeof value === "boolean";
    case ServiceType.RATING_NUMERICAL:
      return (
        value === null ||
        (typeof value === "number" &&
          Number.isSafeInteger(value) &&
          value >= service.min_stars &&
          value <= service.max_stars)
      );
    case ServiceType.RATING_INC_DEC:
      return (
        typeof value === "number" && Number.isSafeInteger(value) && value >= 0
      );
    default:
      service satisfies never;
      throw new Error("Unhandled rating service type.");
  }
}

export function getRatingChange(
  operation: RatingOperation,
  ratings: FileMetadata["ratings"],
  service: RatingServiceInfo,
): RatingChange | { error: string } {
  let previousValue: RatingValue | undefined;
  if (ratings !== undefined) {
    previousValue =
      ratings[operation.serviceKey] ??
      (service.type === ServiceType.RATING_INC_DEC ? 0 : null);
    if (!isValidRatingValue(service, previousValue))
      return { error: "The current rating is not valid for this service." };
  }
  let value: RatingValue;
  switch (operation.type) {
    case "set":
      value = operation.value;
      break;
    case "adjust":
      if (service.type !== ServiceType.RATING_INC_DEC)
        return {
          error: "Only increment/decrement services support adjustments.",
        };
      if (previousValue === undefined)
        return { error: "Load the current rating before adjusting it." };
      if (typeof previousValue !== "number")
        return { error: "The current rating is not valid for this service." };
      value = Math.max(0, previousValue + operation.delta);
      break;
    default:
      operation satisfies never;
      throw new Error("Unhandled rating operation.");
  }
  if (!isValidRatingValue(service, value))
    return { error: "The requested rating is not valid for this service." };
  return { value, previousValue };
}
