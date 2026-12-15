// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { FileDetailSettingsCard } from "./-components/file-detail-settings-card";
import { FileViewerSettingsCard } from "./-components/file-viewer-settings-card";
import { QuickActionsSettingsCard } from "./-components/quick-actions-settings-card";
import { RatingsSettingsCard } from "./-components/ratings-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/files")({
  component: SettingsFilesComponent,
  beforeLoad: () => ({
    getTitle: () => "Files settings",
    useHistoryBack: true,
  }),
});

function SettingsFilesComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Files Settings
      </Heading>
      <SettingsSectionAnchor id="media-viewer">
        <FileViewerSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="file-detail">
        <FileDetailSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="quick-actions">
        <QuickActionsSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="ratings">
        <RatingsSettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
