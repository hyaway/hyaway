// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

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
  SettingsHeader,
  SettingsTitle,
} from "@/components/settings/settings-ui";
import { Separator } from "@/components/ui-primitives/separator";
import { useHasRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";

export function ReviewSettingsPopover() {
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
      <ReviewQueueSettings idPrefix="popover-" />
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{REVIEW_CONTROLS_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <ReviewControlsSettings idPrefix="popover-" />
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{FILE_DETAIL_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <FileDetailSettings idPrefix="popover-" />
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
