// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import type {
  FileMetadata,
  RatingServiceInfo,
  RatingValue,
  ServiceInfo,
} from "@/integrations/hydrus-api/models";
import type {
  FileOperationAvailability,
  FileOperationDispatch,
} from "@/lib/file-operation-results";
import { ServiceType, isRatingService } from "@/integrations/hydrus-api/models";

export type RatingOperation =
  | { type: "set"; serviceKey: string; value: RatingValue }
  | { type: "adjust"; serviceKey: string; delta: 1 | -1 };

export type RatingTarget = Pick<FileMetadata, "file_id"> & {
  ratings?: Readonly<Partial<NonNullable<FileMetadata["ratings"]>>>;
};

export type RatingServices =
  | { status: "pending" | "error" }
  | {
      status: "success";
      byKey: Readonly<Partial<Record<string, ServiceInfo>>>;
    };

const UNAVAILABLE_MESSAGES = {
  "invalid-file": "A valid file ID is required.",
  "service-required": "Choose a rating service.",
  "permissions-loading": "Checking rating permission.",
  "missing-permission": "No permission to edit file ratings.",
  "services-loading": "Loading rating services.",
  "services-failed": "Rating services could not be loaded.",
  "service-missing": "The selected rating service no longer exists.",
  "unsupported-service": "The selected service is not a rating service.",
  "unsupported-adjustment":
    "Only increment/decrement services support adjustments.",
  "read-only-service": "The selected rating service is read-only.",
  "invalid-rating": "The requested rating is not valid for this service.",
  "invalid-current-rating": "The current rating is not valid for this service.",
  "invalid-delta": "A rating adjustment must be +1 or -1.",
  "metadata-required": "Load the current rating before adjusting it.",
  pending:
    "A rating operation is already in progress for this file and service.",
} as const;

type UnavailableReason = keyof typeof UNAVAILABLE_MESSAGES;
type NotReady = Exclude<
  FileOperationAvailability<UnavailableReason>,
  { status: "ready" }
>;

export type RatingAvailability =
  | NotReady
  | {
      status: "ready";
      value: RatingValue;
      previousValue: RatingValue | undefined;
    };

export type RatingExecution =
  | NotReady
  | (FileOperationDispatch & { previousValue: RatingValue | undefined });

export type RatingExecutor = (
  operation: RatingOperation,
  target: RatingTarget,
) => RatingExecution;

export interface RatingCapabilities {
  canEditRatings: boolean | undefined;
  services: RatingServices;
  readOnlyServiceKeys: ReadonlySet<string>;
  isPending: boolean;
}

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

export function resolveRatingOperation(
  operation: RatingOperation,
  target: RatingTarget,
  capabilities: RatingCapabilities,
): RatingAvailability {
  const unavailable = (reason: UnavailableReason): NotReady => ({
    status: "unavailable",
    reason,
    message: UNAVAILABLE_MESSAGES[reason],
  });

  if (!Number.isSafeInteger(target.file_id) || target.file_id <= 0) {
    return unavailable("invalid-file");
  }
  if (!operation.serviceKey.trim()) return unavailable("service-required");
  if (capabilities.canEditRatings === undefined) {
    return unavailable("permissions-loading");
  }
  if (!capabilities.canEditRatings) return unavailable("missing-permission");

  const { services } = capabilities;
  switch (services.status) {
    case "pending":
      return unavailable("services-loading");
    case "error":
      return unavailable("services-failed");
    case "success":
      break;
    default:
      services satisfies never;
      throw new Error("Unhandled rating service state.");
  }

  const service = services.byKey[operation.serviceKey];
  if (!service) return unavailable("service-missing");
  if (!isRatingService(service)) return unavailable("unsupported-service");
  if (capabilities.readOnlyServiceKeys.has(operation.serviceKey)) {
    return unavailable("read-only-service");
  }
  if (capabilities.isPending) return unavailable("pending");

  let previousValue: RatingValue | undefined;
  if (target.ratings === undefined) {
    previousValue = undefined;
  } else {
    const current = target.ratings[operation.serviceKey];
    if (current === undefined || current === null) {
      switch (service.type) {
        case ServiceType.RATING_LIKE:
        case ServiceType.RATING_NUMERICAL:
          previousValue = null;
          break;
        case ServiceType.RATING_INC_DEC:
          previousValue = 0;
          break;
        default:
          service satisfies never;
          throw new Error("Unhandled rating service type.");
      }
    } else {
      if (!isValidRatingValue(service, current)) {
        return unavailable("invalid-current-rating");
      }
      previousValue = current;
    }
  }

  let value: RatingValue;
  switch (operation.type) {
    case "set":
      value = operation.value;
      break;
    case "adjust":
      if (service.type !== ServiceType.RATING_INC_DEC) {
        return unavailable("unsupported-adjustment");
      }
      if (![-1, 1].includes(operation.delta)) {
        return unavailable("invalid-delta");
      }
      if (previousValue === undefined) return unavailable("metadata-required");
      if (typeof previousValue !== "number") {
        return unavailable("invalid-current-rating");
      }
      value = Math.max(0, previousValue + operation.delta);
      break;
    default:
      operation satisfies never;
      throw new Error("Unhandled rating operation.");
  }
  if (!isValidRatingValue(service, value)) return unavailable("invalid-rating");
  if (previousValue !== undefined && previousValue === value) {
    return { status: "unchanged" };
  }
  return { status: "ready", value, previousValue };
}
