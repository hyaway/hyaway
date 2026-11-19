// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ReviewSwipeActionsSummary } from "./review-swipe-actions-summary";
import {
  FILE_VIEWER_SETTINGS_TITLE,
  FileViewerSettings,
} from "@/components/settings/file-viewer-settings";
import {
  FILE_DETAIL_SETTINGS_TITLE,
  FileDetailSettings,
} from "@/components/settings/file-detail-settings";
import {
  REVIEW_CONTROLS_SETTINGS_TITLE,
  ReviewControlsSettings,
} from "@/components/settings/review-controls-settings";
import {
  REVIEW_QUEUE_SETTINGS_TITLE,
  ReviewQueueSettings,
} from "@/components/settings/review-queue-settings";
import {
  RATINGS_SETTINGS_TITLE,
  RatingsSettings,
} from "@/components/settings/ratings-settings";
import {
  QUICK_ACTIONS_SETTINGS_TITLE,
  QuickActionsSettings,
} from "@/components/settings/quick-actions-settings";
import { SettingsPopover } from "@/components/settings/settings-popover";
import {
  GalleryBackgroundSettings,
  GalleryEntryAnimationSettings,
  GalleryHorizontalGapSettings,
  GalleryHoverSettings,
  GalleryQuickActionsDisplaySettings,
} from "@/components/settings/thumbnail-gallery-display-settings";
import { SettingsGroup } from "@/components/settings/setting-fields";
import {
  SettingsHeader,
  SettingsTitle,
} from "@/components/settings/settings-ui";
import { Separator } from "@/components/ui-primitives/separator";
import { useHasRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";

export function ReviewSettingsPopover({
  preparing = false,
}: {
  preparing?: boolean;
}) {
  const hasRatingServices = useHasRatingServices();

  return (
    <SettingsPopover label="Settings">
      <SettingsHeader>
        <SettingsTitle>{FILE_VIEWER_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <FileViewerSettings
        idPrefix="popover-"
        openMultiple
        defaultSections="all"
        hideExpandedSettings
        showReviewDisplayMode
      />
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{REVIEW_QUEUE_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <ReviewQueueSettings idPrefix="popover-" hideClearQueue={preparing} />
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{REVIEW_CONTROLS_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <ReviewControlsSettings
        idPrefix="popover-"
        hideSwipeActions={preparing}
        swipeActionsContent={
          preparing ? undefined : <ReviewSwipeActionsSummary />
        }
      />
      {!preparing && (
        <>
          <Separator className="my-2" />
          <SettingsHeader>
            <SettingsTitle>{FILE_DETAIL_SETTINGS_TITLE}</SettingsTitle>
          </SettingsHeader>
          <FileDetailSettings idPrefix="popover-" />
        </>
      )}
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{QUICK_ACTIONS_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <QuickActionsSettings idPrefix="popover-" />
      {hasRatingServices && (
        <>
          <Separator className="my-2" />

          <SettingsHeader>
            <SettingsTitle>{RATINGS_SETTINGS_TITLE}</SettingsTitle>
          </SettingsHeader>
          <RatingsSettings idPrefix="popover-" />
        </>
      )}
    </SettingsPopover>
  );
}

export function ReviewResultsSettingsPopover() {
  const hasRatingServices = useHasRatingServices();

  return (
    <SettingsPopover label="Settings">
      <SettingsHeader>
        <SettingsTitle>Filmstrips</SettingsTitle>
      </SettingsHeader>
      <SettingsGroup>
        <p className="text-muted-foreground text-xs">
          These thumbnail settings are shared with galleries. Some quick action
          layouts use a combined menu in filmstrips.
        </p>
        <GalleryBackgroundSettings />
        <GalleryHorizontalGapSettings
          idPrefix="popover-"
          label="Between thumbnails"
        />
        <GalleryEntryAnimationSettings idPrefix="popover-" />
        <GalleryHoverSettings idPrefix="popover-" />
        <GalleryQuickActionsDisplaySettings idPrefix="popover-" />
      </SettingsGroup>
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{QUICK_ACTIONS_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <QuickActionsSettings idPrefix="popover-" />
      {hasRatingServices && (
        <>
          <Separator className="my-2" />
          <SettingsHeader>
            <SettingsTitle>{RATINGS_SETTINGS_TITLE}</SettingsTitle>
          </SettingsHeader>
          <RatingsSettings idPrefix="popover-" showReviewSetting={false} />
        </>
      )}
    </SettingsPopover>
  );
}
