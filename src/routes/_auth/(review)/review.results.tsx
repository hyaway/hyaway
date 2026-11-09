// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  Navigate,
  Outlet,
  createFileRoute,
  redirect,
} from "@tanstack/react-router";
import {
  getReviewQueueIsComplete,
  useReviewQueueIsComplete,
} from "@/stores/review-queue-store";

export const Route = createFileRoute("/_auth/(review)/review/results")({
  component: ResultsLayout,
  beforeLoad: () => {
    if (!getReviewQueueIsComplete()) throw redirect({ to: "/review" });
    return { getTitle: () => "Review results" };
  },
});

function ResultsLayout() {
  const isComplete = useReviewQueueIsComplete();
  return isComplete ? <Outlet /> : <Navigate to="/review" replace />;
}
