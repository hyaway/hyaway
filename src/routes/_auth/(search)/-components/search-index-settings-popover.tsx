// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { DefaultQuerySettings } from "@/components/settings/default-query-settings";
import { SearchDeletionSettings } from "@/components/settings/search-deletion-settings";
import { SearchHydrusPageSettings } from "@/components/settings/search-settings";
import { SearchRetentionSettings } from "@/components/settings/search-retention-settings";
import { SettingsPopover } from "@/components/settings/settings-popover";
import {
  SettingsHeader,
  SettingsTitle,
} from "@/components/settings/settings-ui";

export function SearchIndexSettingsPopover() {
  return (
    <SettingsPopover label="Settings">
      <SettingsHeader>
        <SettingsTitle>Search</SettingsTitle>
      </SettingsHeader>
      <DefaultQuerySettings />
      <SearchHydrusPageSettings />
      <SearchRetentionSettings />
      <SearchDeletionSettings />
    </SettingsPopover>
  );
}
