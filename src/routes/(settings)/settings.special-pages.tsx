// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { HistorySettingsCard } from "./-components/history-settings-card";
import { ScratchpadSettingsCard } from "./-components/scratchpad-settings-card";
import { SearchLimitsSettingsCard } from "./-components/search-limits-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/special-pages")({
  component: SettingsSpecialPagesComponent,
  beforeLoad: () => ({
    getTitle: () => "Special pages settings",
    useHistoryBack: true,
  }),
});

function SettingsSpecialPagesComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Special Pages Settings
      </Heading>
      <SettingsSectionAnchor id="watch-history">
        <HistorySettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="search-limits">
        <SearchLimitsSettingsCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="scratchpad">
        <ScratchpadSettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
