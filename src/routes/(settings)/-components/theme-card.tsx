// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconPalette } from "@tabler/icons-react";
import {
  Item,
  ItemContent,
  ItemMedia,
  ItemTitle,
} from "@/components/ui-primitives/item";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import { useThemeActions, useThemePreference } from "@/stores/theme-store";
import type { Theme } from "@/stores/theme-store";

export function ThemeCard() {
  const themePreference = useThemePreference();
  const { setThemePreference } = useThemeActions();

  return (
    <Item variant="muted" size="sm" className="justify-between gap-3">
      <div className="flex items-center gap-3.5">
        <ItemMedia variant="icon">
          <IconPalette className="size-5" aria-hidden="true" />
        </ItemMedia>
        <ItemContent>
          <ItemTitle>Theme</ItemTitle>
        </ItemContent>
      </div>
      <ToggleGroup
        aria-label="Theme"
        value={[themePreference]}
        onValueChange={(value) => {
          const newValue = value[0] as Theme | undefined;
          if (newValue) {
            setThemePreference(newValue);
          }
        }}
        variant="outline"
        size="sm"
      >
        <ToggleGroupItem value="light">Light</ToggleGroupItem>
        <ToggleGroupItem value="dark">Dark</ToggleGroupItem>
        <ToggleGroupItem value="system">System</ToggleGroupItem>
      </ToggleGroup>
    </Item>
  );
}
