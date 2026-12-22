// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Link, createFileRoute } from "@tanstack/react-router";
import { IconChevronRight } from "@tabler/icons-react";
import { Heading } from "@/components/ui-primitives/heading";
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui-primitives/item";
import { SETTINGS_NAV_GROUPS } from "./-components/settings-nav-config";
import { SettingsSectionAnchor } from "./-components/settings-section-anchor";
import { ThemeCard } from "./-components/theme-card";
import { AppUpdates } from "./-components/app-updates";

export const Route = createFileRoute("/(settings)/settings/")({
  component: SettingsIndexComponent,
});

function SettingsIndexComponent() {
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <Heading level={2} className="sr-only">
        All settings
      </Heading>
      {SETTINGS_NAV_GROUPS.map((group) => (
        <section key={group.id} className="flex flex-col gap-2">
          {group.label && (
            <h3 className="text-foreground px-1 text-base font-medium">
              {group.label}
            </h3>
          )}
          {group.id === "features" && (
            <SettingsSectionAnchor id="theme">
              <ThemeCard />
            </SettingsSectionAnchor>
          )}
          <ItemGroup className="gap-2">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <Item
                  key={item.to}
                  variant="muted"
                  size="sm"
                  render={<Link to={item.to} />}
                  className="flex-nowrap"
                >
                  <ItemMedia variant="icon">
                    <Icon className="size-5" aria-hidden="true" />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{item.name}</ItemTitle>
                    <ItemDescription>{item.description}</ItemDescription>
                  </ItemContent>
                  <IconChevronRight
                    className="text-muted-foreground size-5 shrink-0"
                    aria-hidden="true"
                  />
                </Item>
              );
            })}
          </ItemGroup>
        </section>
      ))}
      <SettingsSectionAnchor id="updates">
        <footer className="@container border-t">
          <Item size="sm">
            <ItemMedia variant="icon">
              <img
                src={`/logo192${import.meta.env.VITE_APP_ICON_SUFFIX}.png`}
                alt=""
                className="size-5"
              />
            </ItemMedia>
            {import.meta.env.PROD ? (
              <AppUpdates />
            ) : (
              <ItemContent>
                <ItemTitle>{import.meta.env.APP_BUILD}</ItemTitle>
              </ItemContent>
            )}
          </Item>
        </footer>
      </SettingsSectionAnchor>
    </div>
  );
}
