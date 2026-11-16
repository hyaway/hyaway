// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  QUICK_ACTIONS_SETTINGS_TITLE,
  QuickActionsSettings,
} from "@/components/settings/quick-actions-settings";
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
import { useQuickActions } from "@/stores/quick-actions-store";

export function QuickActionsSettingsCard() {
  const { reset } = useQuickActions();

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <SettingsCardTitle>{QUICK_ACTIONS_SETTINGS_TITLE}</SettingsCardTitle>
          <SettingsResetButton onReset={reset} />
        </div>
        <CardDescription>
          Choose quick actions shared across file views.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <QuickActionsSettings idPrefix="settings-" />
      </CardContent>
    </Card>
  );
}
