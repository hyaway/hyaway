// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { getSwipeBindingDescriptor } from "./-components/review-swipe-descriptors";
import type {
  GetServicesResponse,
  LocalTagServiceInfo,
  RatingServiceInfo,
} from "@/integrations/hydrus-api/models";
import type { SwipeDirection } from "@/stores/review-settings-store";
import { ServiceType, isRatingService } from "@/integrations/hydrus-api/models";
import {
  SWIPE_DIRECTIONS,
  getReviewSwipeBinding,
} from "@/stores/review-settings-store";
import { getReviewQueueHistory } from "@/stores/review-queue-store";

export const Route = createFileRoute(
  "/_auth/(review)/review/results/$direction",
)({
  component: () => <Outlet />,
  beforeLoad: ({ params, location, context }) => {
    if (
      location.pathname.replace(/\/$/, "") ===
      `/review/results/${params.direction}`
    ) {
      throw redirect({
        to: "/review/results",
        hash: `review-${params.direction}`,
      });
    }
    return {
      getTitle: () => {
        const direction = SWIPE_DIRECTIONS.find(
          (value) => value === params.direction,
        );
        if (!direction) return "Review results";
        const services =
          context.queryClient.getQueryData<GetServicesResponse>(["getServices"])
            ?.services ?? {};
        const ratings = new Map<string, RatingServiceInfo>();
        const tags = new Map<string, LocalTagServiceInfo>();
        for (const [key, service] of Object.entries(services)) {
          if (isRatingService(service)) ratings.set(key, service);
          if (service.type === ServiceType.LOCAL_TAG_DOMAIN)
            tags.set(key, service);
        }
        const getLabel = (value: SwipeDirection) =>
          getSwipeBindingDescriptor(
            getReviewSwipeBinding(value),
            ratings,
            tags,
          ).label.replace(/\n/g, " · ");
        const label = getLabel(direction);
        const populatedDirections = new Set(
          getReviewQueueHistory().map((entry) => entry.direction),
        );
        const hasDuplicate =
          populatedDirections.has(direction) &&
          [...populatedDirections].some(
            (value) => value !== direction && getLabel(value) === label,
          );
        return hasDuplicate
          ? `${direction[0].toUpperCase()}${direction.slice(1)} ${label[0].toLowerCase()}${label.slice(1)}`
          : label;
      },
    };
  },
});
