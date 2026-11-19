// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconPlayerStopFilled } from "@tabler/icons-react";
import { Navigate, createFileRoute } from "@tanstack/react-router";
import { FileTagsSidebar } from "@/components/tag/file-tags-sidebar";
import { SwipeBindingsConfig } from "@/components/settings/swipe-bindings/swipe-bindings-config";
import { EmptyState } from "@/components/page-shell/empty-state";
import { PageHeaderActions } from "@/components/page-shell/page-header-actions";
import { PageHeading } from "@/components/page-shell/page-heading";
import { Button, LinkButton } from "@/components/ui-primitives/button";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui-primitives/tooltip";
import {
  useReviewDirectionStats,
  useReviewQueueActions,
  useReviewQueueCount,
  useReviewQueueCurrentFileId,
  useReviewQueueCurrentIndex,
  useReviewQueueHistory,
  useReviewQueueIsComplete,
  useReviewQueueIsEmpty,
} from "@/stores/review-queue-store";
import { Progress } from "@/components/ui-primitives/progress";
import { useReviewImmersiveMode } from "@/stores/review-settings-store";
import { cn } from "@/lib/utils";
import {
  ReviewSwipeDeckVisual,
  useReviewSwipeDeck,
} from "./-components/review-swipe-deck";
import { ReviewStatsBreakdown } from "./-components/review-stats-breakdown";
import { ReviewSettingsPopover } from "./-components/review-settings-popover";
import { useReviewImmersiveEffects } from "./-components/use-review-immersive-effects";
import { ReviewFooter } from "./-components/review-footer";

export const Route = createFileRoute("/_auth/(review)/review/")({
  component: ReviewPage,
});

function ReviewPage() {
  const isEmpty = useReviewQueueIsEmpty();
  const isComplete = useReviewQueueIsComplete();
  if (isComplete) return <Navigate to="/review/results" replace />;

  if (isEmpty) {
    return (
      <div className="flex min-w-0 flex-col overflow-hidden">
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
          className="border px-4 pt-6 pb-8"
        />
      </div>
    );
  }

  return <ActiveReview />;
}

function ActiveReview() {
  const count = useReviewQueueCount();
  const currentFileId = useReviewQueueCurrentFileId();
  const currentIndex = useReviewQueueCurrentIndex();
  const history = useReviewQueueHistory();
  const directionStats = useReviewDirectionStats();
  const { skipToEnd } = useReviewQueueActions();
  const deckState = useReviewSwipeDeck();
  const isImmersive = useReviewImmersiveMode();
  useReviewImmersiveEffects();

  const progress = count > 0 ? (currentIndex / count) * 100 : 0;

  // Calculate available height accounting for header, footer, and main padding
  // The deck will size itself based on viewport
  return (
    <div className={cn("flex h-full flex-col", isImmersive && "relative z-45")}>
      {currentFileId !== undefined && (
        <FileTagsSidebar fileId={currentFileId} />
      )}
      <PageHeaderActions>
        <ReviewSettingsPopover />
      </PageHeaderActions>

      {/* Progress indicator */}
      <div
        data-review-progress=""
        className={cn(
          "text-muted-foreground flex shrink-0 items-center gap-2 px-4 text-sm tabular-nums",
          isImmersive
            ? "fixed inset-x-0 top-0 z-60 py-2"
            : "-mx-4 pt-0 pb-1 sm:-mx-6",
        )}
      >
        <Progress value={progress} className="min-w-0 flex-1" />
        {history.length > 0 && (
          <ReviewStatsBreakdown
            stats={directionStats}
            bindings={deckState.bindings}
            variant="inline"
            showLabels={false}
            className="shrink-0 flex-nowrap"
          />
        )}
        <span className="shrink-0">
          {currentIndex + 1}/{count}
        </span>
        <Tooltip>
          <TooltipTrigger
            render={(props) => (
              <Button
                {...props}
                variant="ghost"
                size="icon-sm"
                onClick={skipToEnd}
                aria-label="End review"
              >
                <IconPlayerStopFilled className="size-4" />
              </Button>
            )}
          />
          <TooltipContent>End review</TooltipContent>
        </Tooltip>
      </div>

      {/* Swipe deck — goes fullscreen in theater mode via CSS only */}
      <div
        className={cn(
          "group flex h-full flex-1 items-center justify-center",
          isImmersive
            ? "bg-background fixed inset-0 z-50 pt-12"
            : "-mx-4 -mb-4 sm:-mx-6",
        )}
      >
        <ReviewSwipeDeckVisual
          visibleFileIds={deckState.visibleFileIds}
          exitingCards={deckState.exitingCards}
          gesturesEnabled={deckState.gesturesEnabled}
          bindings={deckState.bindings}
          canUndo={deckState.canUndo}
          skipAnimationRef={deckState.skipAnimationRef}
          handleSwipe={deckState.handleGestureSwipe}
          handleExitComplete={deckState.handleExitComplete}
        />
      </div>

      {/* Footer - renders via portal */}
      <ReviewFooter
        onSwipe={deckState.handleInstantSwipe}
        onUndo={deckState.performUndo}
        undoCount={history.length}
      />
    </div>
  );
}
