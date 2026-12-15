// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { DefaultQuerySettings } from "@/components/settings/default-query-settings";
import { SearchDeletionSettings } from "@/components/settings/search-deletion-settings";
import { SearchHydrusPageSettings } from "@/components/settings/search-settings";
import { SearchRetentionSettings } from "@/components/settings/search-retention-settings";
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
import { useSearchSettingsActions } from "@/stores/search-settings-store";

export function SearchSettingsCard() {
  const { resetSearchData } = useSearchSettingsActions();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <SettingsCardTitle>Saved searches</SettingsCardTitle>
          <SettingsResetButton onReset={resetSearchData} />
        </div>
        <CardDescription>
          Configure query defaults and saved search data.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <DefaultQuerySettings />
        <div className="border-border border-t pt-4">
          <SearchHydrusPageSettings />
        </div>
        <div className="border-border border-t pt-4">
          <SearchRetentionSettings />
        </div>
        <div className="border-border border-t pt-4">
          <SearchDeletionSettings />
        </div>
      </CardContent>
    </Card>
  );
}
