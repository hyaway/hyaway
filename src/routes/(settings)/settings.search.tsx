// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { SearchAppearanceSettingsCard } from "./-components/search-appearance-settings-card";
import { SearchSettingsCard } from "./-components/search-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/search")({
  component: SettingsSearchComponent,
  beforeLoad: () => ({
    getTitle: () => "Search settings",
    useHistoryBack: true,
  }),
});

function SettingsSearchComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Search Settings
      </Heading>
      <SettingsSectionAnchor id="search-appearance">
        <SearchAppearanceSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="saved-searches">
        <SearchSettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
