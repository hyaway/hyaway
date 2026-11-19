// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createElement } from "react";
import { IconCards } from "@tabler/icons-react";
import { useThumbnailGalleryContext } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { useReviewQueueRemaining } from "@/stores/review-queue-store";
import { useReviewQueueNavigation } from "@/hooks/use-review-queue-navigation";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ComponentType, SVGProps } from "react";

/** Cards icon with a plus badge overlapping the front card */
const IconCardsPlus: ComponentType<SVGProps<SVGSVGElement>> = (props) =>
  createElement(
    "span",
    { className: "inline-flex items-center" },
    createElement(IconCards, props),
    createElement(
      "span",
      {
        className:
          "-ml-1.5 text-xl font-normal [-webkit-text-stroke:3px_var(--color-muted)]",
      },
      "+",
    ),
    createElement(
      "span",
      {
        className: "-ml-[1ch] text-xl font-normal",
      },
      "+",
    ),
  );

/**
 * Hook that provides review queue actions for gallery pages.
 * Returns an array of FloatingFooterAction objects ready to pass to PageFloatingFooter.
 */
export function useReviewActions(): Array<FloatingFooterAction> {
  const { state, meta } = useThumbnailGalleryContext();
  const reviewFileIds = state.view.reviewFileIds;
  const reviewSource = meta.reviewSource;
  const { startReview, addToReview } = useReviewQueueNavigation();
  const queueRemaining = useReviewQueueRemaining();

  const hasFiles = reviewFileIds.length > 0;

  const handleReview = () => {
    startReview(reviewFileIds, reviewSource);
  };

  const handleAddToQueue = () => {
    addToReview(reviewFileIds, reviewSource);
  };

  if (!hasFiles) {
    return [];
  }

  if (queueRemaining > 0) {
    return [
      {
        id: "review-replace",
        label: "New review",
        icon: IconCards,
        onClick: handleReview,
      },
      {
        id: "review-add",
        label: "Add to review",
        icon: IconCardsPlus,
        onClick: handleAddToQueue,
      },
    ];
  }

  return [
    {
      id: "review",
      label: "Review",
      icon: IconCards,
      onClick: handleReview,
    },
  ];
}
