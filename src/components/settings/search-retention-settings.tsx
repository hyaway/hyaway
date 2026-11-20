// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useId } from "react";
import { DAY_IN_MS } from "@/lib/time-constants";
import {
  useDeleteHiddenSearchesAfterMs,
  useHideUnpinnedSearchesAfterMs,
  useSearchSettingsActions,
} from "@/stores/search-settings-store";
import { SliderField } from "./setting-fields";
import { SettingsSubheading } from "./settings-ui";

export const SEARCH_RETENTION_SETTINGS_TITLE = "Search retention";

export function SearchRetentionSettings() {
  const id = useId();
  const hideAfterMs = useHideUnpinnedSearchesAfterMs();
  const deleteAfterMs = useDeleteHiddenSearchesAfterMs();
  const { setHideUnpinnedSearchesAfterMs, setDeleteHiddenSearchesAfterMs } =
    useSearchSettingsActions();

  return (
    <div className="flex flex-col gap-4">
      <SettingsSubheading>{SEARCH_RETENTION_SETTINGS_TITLE}</SettingsSubheading>
      <SliderField
        id={`${id}-hide-days`}
        label="Hide after"
        value={hideAfterMs === null ? 31 : hideAfterMs / DAY_IN_MS}
        min={1}
        max={31}
        step={1}
        formatValue={formatRetentionDays}
        onValueChange={(days) =>
          setHideUnpinnedSearchesAfterMs(days === 31 ? null : days * DAY_IN_MS)
        }
        commitOnRelease
      />
      <SliderField
        id={`${id}-delete-days`}
        label="Delete hidden after"
        value={deleteAfterMs === null ? 31 : deleteAfterMs / DAY_IN_MS}
        min={1}
        max={31}
        step={1}
        formatValue={formatRetentionDays}
        onValueChange={(days) =>
          setDeleteHiddenSearchesAfterMs(days === 31 ? null : days * DAY_IN_MS)
        }
        commitOnRelease
        variant="destructive"
      />
      <p className="text-muted-foreground text-xs">
        Hide unpinned searches not opened or edited recently. Optionally delete
        them once they've been hidden for the selected period.
      </p>
    </div>
  );
}

function formatRetentionDays(days: number) {
  return days === 31 ? "Never" : `${days} ${days === 1 ? "day" : "days"}`;
}
