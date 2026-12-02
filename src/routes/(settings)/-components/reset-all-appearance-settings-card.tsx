// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { SettingsCardTitle } from "@/components/settings/settings-ui";
import { Button } from "@/components/ui-primitives/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui-primitives/card";
import { useFileViewerSettingsActions } from "@/stores/file-viewer-settings-store";
import { useGalleryFilterActions } from "@/stores/gallery-filter-store";
import { useGallerySettingsActions } from "@/stores/gallery-settings-store";
import { useThumbnailInteractionSettingsActions } from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActions } from "@/stores/quick-actions-store";
import { usePagesSettingsActions } from "@/stores/pages-settings-store";
import { useRatingsSettingsActions } from "@/stores/ratings-settings-store";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
import { useTagsSettingsActions } from "@/stores/tags-settings-store";
import { useReviewQueueIsEmpty } from "@/stores/review-queue-store";

export function ResetAllAppearanceSettingsCard() {
  const { reset: resetGallery } = useGallerySettingsActions();
  const { resetDefaults: resetGalleryFilterDefaults } =
    useGalleryFilterActions();
  const { reset: resetThumbnailInteractions } =
    useThumbnailInteractionSettingsActions();
  const { reset: resetQuickActions } = useQuickActions();
  const { reset: resetFileViewer } = useFileViewerSettingsActions();
  const { reset: resetPages } = usePagesSettingsActions();
  const { reset: resetRatings } = useRatingsSettingsActions();
  const { reset: resetTags } = useTagsSettingsActions();
  const { resetControlsSettings: resetReviewControls, resetBindings } =
    useReviewSettingsActions();
  const isEmpty = useReviewQueueIsEmpty();
  // Disable bindings when queue has items (active or complete)
  // NOTE: Same logic exists in:
  // - components/settings/review-controls-settings.tsx
  // - routes/(settings)/-components/review-controls-settings-card.tsx
  const hasActiveQueue = !isEmpty;

  const handleResetAll = () => {
    resetGallery();
    resetGalleryFilterDefaults();
    resetThumbnailInteractions();
    resetQuickActions();
    resetFileViewer();
    resetPages();
    resetRatings();
    resetTags();
    resetReviewControls();
    if (!hasActiveQueue) {
      resetBindings();
    }
  };

  return (
    <Card>
      <CardHeader>
        <SettingsCardTitle>Reset all appearance settings</SettingsCardTitle>
        <CardDescription>
          Reset all settings on this page to their default values. This does not
          affect your theme preference.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <Button variant="destructive" onClick={handleResetAll}>
          Reset appearance settings
        </Button>
      </CardContent>
    </Card>
  );
}
