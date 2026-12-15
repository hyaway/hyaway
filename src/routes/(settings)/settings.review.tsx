// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { ReviewControlsSettingsCard } from "./-components/review-controls-settings-card";
import { ReviewQueueSettingsCard } from "./-components/review-queue-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/review")({
  component: SettingsReviewComponent,
  beforeLoad: () => ({
    getTitle: () => "Review settings",
    useHistoryBack: true,
  }),
});

function SettingsReviewComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Review Settings
      </Heading>
      <SettingsSectionAnchor id="review-queue">
        <ReviewQueueSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="review-controls">
        <ReviewControlsSettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
