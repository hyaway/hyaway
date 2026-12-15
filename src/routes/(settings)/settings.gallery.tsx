// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { MetadataSettingsCard } from "./-components/metadata-settings-card";
import { TagsSidebarSettingsCard } from "./-components/tags-sidebar-settings-card";
import { ThumbnailGalleryDisplaySettingsCard } from "./-components/thumbnail-gallery-display-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/gallery")({
  component: SettingsGalleryComponent,
  beforeLoad: () => ({
    getTitle: () => "Gallery settings",
    useHistoryBack: true,
  }),
});

function SettingsGalleryComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Gallery Settings
      </Heading>
      <SettingsSectionAnchor id="thumbnail-gallery">
        <ThumbnailGalleryDisplaySettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="metadata-cache">
        <MetadataSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="tags-sidebar">
        <TagsSidebarSettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
