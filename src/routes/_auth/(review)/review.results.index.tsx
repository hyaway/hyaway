// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { ReviewCompletion } from "./-components/review-completion";
import { useReviewBindings } from "./-components/review-swipe-deck";
import { ReviewResultsSettingsPopover } from "./-components/review-settings-popover";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { useReviewDirectionStats } from "@/stores/review-queue-store";

export const Route = createFileRoute("/_auth/(review)/review/results/")({
  component: ResultsPage,
});

function ResultsPage() {
  const stats = useReviewDirectionStats();
  const { bindings } = useReviewBindings();
  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col items-center justify-center">
      <PageHeaderActions>
        <ReviewResultsSettingsPopover />
      </PageHeaderActions>
      <ReviewCompletion stats={stats} bindings={bindings} />
    </div>
  );
}
