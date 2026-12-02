// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  TAGS_SIDEBAR_SETTINGS_TITLE,
  THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE,
  TagsSidebarSettings,
  ThumbnailGalleryDisplaySettings,
} from "@/components/settings/thumbnail-gallery-display-settings";
import {
  RATINGS_SETTINGS_TITLE,
  RatingsSettings,
} from "@/components/settings/ratings-settings";
import {
  QUICK_ACTIONS_SETTINGS_TITLE,
  QuickActionsSettings,
} from "@/components/settings/quick-actions-settings";
import {
  SettingsHeader,
  SettingsTitle,
} from "@/components/settings/settings-ui";
import { SettingsPopover } from "@/components/settings/settings-popover";
import { Separator } from "@/components/ui-primitives/separator";
import { useHasRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";

export function ThumbnailGalleryDisplaySettingsContent({
  filterViewKey,
}: {
  filterViewKey?: string;
} = {}) {
  const hasRatingServices = useHasRatingServices();

  return (
    <>
      <SettingsHeader className="mb-0">
        <SettingsTitle>
          {THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE}
        </SettingsTitle>
      </SettingsHeader>
      <ThumbnailGalleryDisplaySettings
        idPrefix="popover-"
        defaultOpen={true}
        filterViewKey={filterViewKey}
      />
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
      <Separator className="my-2" />
      <SettingsHeader>
        <SettingsTitle>{TAGS_SIDEBAR_SETTINGS_TITLE}</SettingsTitle>
      </SettingsHeader>
      <TagsSidebarSettings idPrefix="popover-" />
    </>
  );
}

export function ThumbnailGalleryDisplaySettingsPopover({
  filterViewKey,
}: {
  filterViewKey?: string;
} = {}) {
  return (
    <SettingsPopover label="Settings">
      <ThumbnailGalleryDisplaySettingsContent filterViewKey={filterViewKey} />
    </SettingsPopover>
  );
}
