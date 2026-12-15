// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Heading } from "@/components/ui-primitives/heading";
import { ApiEndpointCard } from "./-components/api-endpoint-card";
import { AccessKeyCard } from "./-components/access-key-card";
import { SessionKeyCard } from "./-components/session-key-card";
import { ResetCard } from "./-components/reset-card";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";

export const Route = createFileRoute("/(settings)/settings/connection")({
  component: SettingsConnectionComponent,
  beforeLoad: () => ({
    getTitle: () => "Connection settings",
    useHistoryBack: true,
  }),
});

function SettingsConnectionComponent() {
  const [settingsKey, setSettingsKey] = useState(0);

  const resetKey = () => {
    setSettingsKey((prev) => prev + 1);
  };

  return (
    <div className="flex max-w-xl flex-col gap-4" key={settingsKey}>
      <Heading level={2} className="sr-only">
        Connection
      </Heading>
      <p className="text-muted-foreground text-sm">
        Connect to your Hydrus client's API.
        <br /> Need help?{" "}
        <a
          href="https://docs.hyaway.com/getting-started"
          target="_blank"
          rel="noopener noreferrer"
          className="text-link underline-offset-4 hover:underline"
        >
          Read the setup guide
        </a>
        .
      </p>
      <SettingsSectionAnchor id="api-endpoint">
        <ApiEndpointCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="access-key">
        <AccessKeyCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="session-key">
        <SessionKeyCard />
      </SettingsSectionAnchor>
      <SettingsSectionAnchor id="reset-connection">
        <ResetCard resetKey={resetKey} />
      </SettingsSectionAnchor>
    </div>
  );
}
