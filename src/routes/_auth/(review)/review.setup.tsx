// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Navigate, createFileRoute, redirect } from "@tanstack/react-router";
import { SwipeBindingsConfig } from "@/components/settings/swipe-bindings/swipe-bindings-config";
import { EmptyState } from "@/components/page-shell/empty-state";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { PageHeading } from "@/components/page-shell/page-heading";
import { LinkButton } from "@/components/ui-primitives/button";
import {
  getReviewQueueIsComplete,
  getReviewQueueIsEmpty,
  useReviewQueueIsComplete,
  useReviewQueueIsEmpty,
} from "@/stores/review-queue-store";
import { ReviewSettingsPopover } from "./-components/review-settings-popover";

export const Route = createFileRoute("/_auth/(review)/review/setup")({
  component: ReviewSetupPage,
  beforeLoad: () => {
    if (!getReviewQueueIsEmpty()) {
      throw redirect({
        to: getReviewQueueIsComplete() ? "/review/results" : "/review",
        replace: true,
      });
    }
  },
});

function ReviewSetupPage() {
  const isEmpty = useReviewQueueIsEmpty();
  const isComplete = useReviewQueueIsComplete();

  if (!isEmpty) {
    return <Navigate to={isComplete ? "/review/results" : "/review"} replace />;
  }

  return (
    <div className="@container/setup flex w-full max-w-[112.75rem] min-w-0 flex-col overflow-hidden">
      <PageHeading title="Review Queue" />
      <PageHeaderActions>
        <ReviewSettingsPopover preparing />
      </PageHeaderActions>
      <SwipeBindingsConfig className="my-4" />
      <EmptyState
        message="No items in review queue. Add files from a page to start reviewing."
        action={
          <LinkButton
            to="/pages"
            search={(current) => ({ ...current, q: undefined })}
            variant="secondary"
          >
            Browse pages
          </LinkButton>
        }
        className="items-start border px-4 pt-6 pb-8 text-start"
      />
    </div>
  );
}
