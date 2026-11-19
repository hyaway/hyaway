// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
} from "@tabler/icons-react";
import { useReviewBindings } from "./review-swipe-deck";
import { getSwipeBindingDescriptor } from "./review-swipe-descriptors";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import { useActiveReviewBindingProfileName } from "@/stores/review-settings-store";

const DIRECTIONS = [
  { direction: "up", label: "Up", Icon: IconArrowUp },
  { direction: "down", label: "Down", Icon: IconArrowDown },
  { direction: "left", label: "Left", Icon: IconArrowLeft },
  { direction: "right", label: "Right", Icon: IconArrowRight },
] as const;

export function ReviewSwipeActionsSummary() {
  const profileName = useActiveReviewBindingProfileName();
  const { bindings } = useReviewBindings();
  const { ratingServicesByKey, isFetched: ratingsFetched } =
    useRatingServices();
  const { localTagServicesByKey, isFetched: tagsFetched } =
    useLocalTagServices();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-muted-foreground text-sm">Profile</span>
        <span className="min-w-0 text-right text-sm font-medium wrap-anywhere">
          {profileName}
        </span>
      </div>
      <dl className="divide-border/60 flex flex-col divide-y">
        {DIRECTIONS.map(({ direction, label, Icon }) => {
          const binding = bindings[direction];
          const descriptor = getSwipeBindingDescriptor(
            binding,
            ratingsFetched ? ratingServicesByKey : undefined,
            tagsFetched ? localTagServicesByKey : undefined,
          );
          const hasSecondaryActions =
            descriptor.secondaryTagActionLabels.length > 0 ||
            descriptor.secondaryRatingActionLabels.length > 0;
          const action =
            binding.fileAction === "skip" && hasSecondaryActions
              ? `Skip\n${descriptor.label}`
              : descriptor.label;
          return (
            <div
              key={direction}
              className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
            >
              <dt className="text-muted-foreground flex w-20 shrink-0 items-center gap-2 text-sm">
                <Icon className="size-4" aria-hidden="true" />
                {label}
              </dt>
              <dd className="min-w-0 text-sm wrap-anywhere whitespace-pre-line">
                {action}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="text-muted-foreground text-xs">
        Swipe actions and profiles can be edited when the review queue is empty.
      </p>
    </div>
  );
}
