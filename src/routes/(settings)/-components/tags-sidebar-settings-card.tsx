// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  TAGS_SIDEBAR_SETTINGS_TITLE,
  TagsSidebarSettings,
} from "@/components/settings/thumbnail-gallery-display-settings";
import { SettingsCardTitle } from "@/components/settings/settings-ui";
import { Card, CardContent, CardHeader } from "@/components/ui-primitives/card";

export function TagsSidebarSettingsCard() {
  return (
    <Card>
      <CardHeader>
        <SettingsCardTitle>{TAGS_SIDEBAR_SETTINGS_TITLE}</SettingsCardTitle>
      </CardHeader>
      <CardContent>
        <TagsSidebarSettings idPrefix="settings-" />
      </CardContent>
    </Card>
  );
}
