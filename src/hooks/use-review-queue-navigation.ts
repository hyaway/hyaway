// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import type { ReviewSource } from "@/stores/review-queue-store";
import { useReviewQueueActions } from "@/stores/review-queue-store";

export function useReviewQueueNavigation() {
  const navigate = useNavigate();
  const { setQueue, addToQueue } = useReviewQueueActions();

  const startReview = useCallback(
    (fileIds: Array<number>, source?: ReviewSource | null) => {
      if (fileIds.length === 0) {
        toast.warning("There are no files to review.");
        return;
      }
      setQueue(fileIds, source);
      void navigate({ to: "/review" });
    },
    [setQueue, navigate],
  );

  const addToReview = useCallback(
    (fileIds: Array<number>, source?: ReviewSource | null) => {
      if (fileIds.length === 0) {
        toast.warning("There are no files to add to review.");
        return;
      }
      addToQueue(fileIds, source);
      void navigate({ to: "/review" });
    },
    [addToQueue, navigate],
  );

  return { startReview, addToReview };
}
