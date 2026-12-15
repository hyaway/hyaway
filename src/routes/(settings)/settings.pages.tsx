// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { Heading } from "@/components/ui-primitives/heading";
import { PagesDisplaySettingsCard } from "./-components/pages-display-settings-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/pages")({
  component: SettingsPagesComponent,
  beforeLoad: () => ({
    getTitle: () => "Pages settings",
    useHistoryBack: true,
  }),
});

function SettingsPagesComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <Heading level={2} className="sr-only">
        Pages Settings
      </Heading>
      <SettingsSectionAnchor id="pages-display">
        <PagesDisplaySettingsCard />
      </SettingsSectionAnchor>
    </div>
  );
}
