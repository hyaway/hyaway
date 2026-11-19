// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconTrashX } from "@tabler/icons-react";
import { SettingsGroup, SwitchField } from "./setting-fields";
import { Button } from "@/components/ui-primitives/button";
import {
  useReviewSettingsActions,
  useReviewTrackWatchHistory,
} from "@/stores/review-settings-store";
import {
  useReviewQueueActions,
  useReviewQueueCount,
} from "@/stores/review-queue-store";

export const REVIEW_QUEUE_SETTINGS_TITLE = "Review queue";

export interface ReviewQueueSettingsProps {
  idPrefix?: string;
  hideClearQueue?: boolean;
}

export function ReviewQueueSettings({
  idPrefix = "",
  hideClearQueue = false,
}: ReviewQueueSettingsProps) {
  const count = useReviewQueueCount();
  const trackWatchHistory = useReviewTrackWatchHistory();
  const { setTrackWatchHistory } = useReviewSettingsActions();
  const { clearQueue } = useReviewQueueActions();

  return (
    <SettingsGroup>
      <SwitchField
        id={`${idPrefix}track-watch-history`}
        label="Track watch history"
        description="Track reviewed files using your watch history settings"
        checked={trackWatchHistory}
        onCheckedChange={setTrackWatchHistory}
      />
      {!hideClearQueue && (
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">Clear queue</span>
            <span className="text-muted-foreground text-xs">
              {count} {count === 1 ? "file" : "files"} in queue
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={clearQueue}
            disabled={count === 0}
          >
            <IconTrashX data-icon="inline-start" />
            Clear
          </Button>
        </div>
      )}
    </SettingsGroup>
  );
}
