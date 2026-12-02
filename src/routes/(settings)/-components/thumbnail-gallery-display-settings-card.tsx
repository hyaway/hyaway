// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE,
  ThumbnailGalleryDisplaySettings,
} from "@/components/settings/thumbnail-gallery-display-settings";
import {
  SettingsCardTitle,
  SettingsResetButton,
} from "@/components/settings/settings-ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui-primitives/card";
import { useGalleryFilterActions } from "@/stores/gallery-filter-store";
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";

export function ThumbnailGalleryDisplaySettingsCard() {
  const { reset } = useGallerySettingsActions();
  const { resetDefaults: resetFilterDefaults } = useGalleryFilterActions();
  const { reset: resetInteractions } = useThumbnailInteractionSettingsActions();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <SettingsCardTitle>
            {THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE}
          </SettingsCardTitle>
          <SettingsResetButton
            onReset={() => {
              reset();
              resetFilterDefaults();
              resetInteractions();
            }}
          />
        </div>
        <CardDescription>
          Configure the gallery layout, thumbnails, and their interactions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ThumbnailGalleryDisplaySettings openMultiple settingsPage />
      </CardContent>
    </Card>
  );
}
