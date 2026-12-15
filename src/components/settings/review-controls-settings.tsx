// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { IconTrashX } from "@tabler/icons-react";
import { Button } from "@/components/ui-primitives/button";
import { Accordion } from "@/components/ui-primitives/accordion";
import {
  MAX_SWIPE_THRESHOLD,
  MIN_SWIPE_THRESHOLD,
  useReviewGesturesEnabled,
  useReviewSettingsActions,
  useReviewShortcutsEnabled,
  useReviewShowGestureThresholds,
  useReviewSwipeThresholds,
} from "@/stores/review-settings-store";
import {
  useReviewQueueActions,
  useReviewQueueCount,
  useReviewQueueIsEmpty,
} from "@/stores/review-queue-store";
import { SwipeBindingsConfig } from "./swipe-bindings/swipe-bindings-config";
import {
  AccordionSection,
  SettingsGroup,
  SliderField,
  SwitchField,
} from "./setting-fields";
import type { ReactNode } from "react";

const REVIEW_THRESHOLD_FINE_STEP = 0.5; // = 1% in UI (display value is v * 2)

function snapReviewSwipeThreshold(value: number) {
  const clamped = Math.min(
    MAX_SWIPE_THRESHOLD,
    Math.max(MIN_SWIPE_THRESHOLD, value),
  );

  // Allowed values are:
  // - 1% (0.5)
  // - then 5% increments (2.5, 5, 7.5, ...)
  const snapValues: Array<number> = [MIN_SWIPE_THRESHOLD];
  for (let v = 2.5; v <= MAX_SWIPE_THRESHOLD + 1e-9; v += 2.5) {
    snapValues.push(Number(v.toFixed(4)));
  }

  let best = snapValues[0];
  let bestDist = Math.abs(clamped - best);
  for (let i = 1; i < snapValues.length; i++) {
    const candidate = snapValues[i];
    const dist = Math.abs(clamped - candidate);
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }

  return best;
}

export const REVIEW_CONTROLS_SETTINGS_TITLE = "Review controls";

export interface ReviewControlsSettingsProps {
  idPrefix?: string;
  /** When true, allows multiple accordion sections to be open at once */
  openMultiple?: boolean;
  /** Accordion sections to open initially (e.g., "swipe-actions", "thresholds") */
  defaultSections?: Array<string>;
  /** Hide the swipe editor when it is already shown on the page */
  hideSwipeActions?: boolean;
  /** Alternative content for swipe actions */
  swipeActionsContent?: ReactNode;
}

export function ReviewControlsSettings({
  idPrefix = "",
  openMultiple = false,
  defaultSections = [],
  hideSwipeActions = false,
  swipeActionsContent,
}: ReviewControlsSettingsProps) {
  const shortcutsEnabled = useReviewShortcutsEnabled();
  const gesturesEnabled = useReviewGesturesEnabled();
  const showGestureThresholds = useReviewShowGestureThresholds();
  const thresholds = useReviewSwipeThresholds();
  const {
    setShortcutsEnabled,
    setGesturesEnabled,
    setShowGestureThresholds,
    setThreshold,
  } = useReviewSettingsActions();

  const count = useReviewQueueCount();
  const isEmpty = useReviewQueueIsEmpty();
  const { clearQueue } = useReviewQueueActions();

  // Disable bindings when queue has items (active or complete)
  // NOTE: Same logic exists in:
  // - routes/(settings)/-components/review-controls-settings-card.tsx
  // - routes/(settings)/-components/reset-all-appearance-settings-card.tsx
  const hasActiveQueue = !isEmpty;

  const [openSections, setOpenSections] =
    useState<Array<string>>(defaultSections);

  return (
    <div className="flex flex-col gap-5">
      <SettingsGroup>
        <SwitchField
          id={`${idPrefix}shortcuts-enabled`}
          label="Keyboard shortcuts"
          description="Use keyboard to archive, trash, or skip files"
          checked={shortcutsEnabled}
          onCheckedChange={setShortcutsEnabled}
        />
        <SwitchField
          id={`${idPrefix}gestures-enabled`}
          label="Swipe gestures"
          description="Swipe cards to archive, trash, or skip files"
          checked={gesturesEnabled}
          onCheckedChange={setGesturesEnabled}
        />
      </SettingsGroup>

      <Accordion
        multiple={openMultiple}
        value={openSections}
        onValueChange={setOpenSections}
        className="border-border rounded-none border-0 border-t"
      >
        {!hideSwipeActions && (
          <AccordionSection value="swipe-actions" title="Swipe actions">
            {swipeActionsContent ?? (
              <>
                {hasActiveQueue && (
                  <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground text-sm">
                        Clear review queue to edit swipe actions and action
                        profiles
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {count} {count === 1 ? "file" : "files"} in review
                      </span>
                    </div>
                    <Button variant="outline" size="sm" onClick={clearQueue}>
                      <IconTrashX data-icon="inline-start" />
                      Clear
                    </Button>
                  </div>
                )}
                <SwipeBindingsConfig
                  showHeader={false}
                  disabled={hasActiveQueue}
                  columns={1}
                />
              </>
            )}
          </AccordionSection>
        )}

        <AccordionSection value="thresholds" title="Swipe thresholds">
          <SettingsGroup>
            <SwitchField
              id={`${idPrefix}show-gesture-thresholds`}
              label="Show gesture thresholds"
              description="Display threshold lines when swiping"
              checked={showGestureThresholds}
              onCheckedChange={setShowGestureThresholds}
              disabled={!gesturesEnabled}
            />
            <SliderField
              id={`${idPrefix}left-threshold`}
              label="Left threshold"
              value={thresholds.left}
              min={MIN_SWIPE_THRESHOLD}
              max={MAX_SWIPE_THRESHOLD}
              step={REVIEW_THRESHOLD_FINE_STEP}
              onValueChange={(v) =>
                setThreshold("left", snapReviewSwipeThreshold(v))
              }
              formatValue={(v) => `${v * 2}%`}
            />
            <SliderField
              id={`${idPrefix}right-threshold`}
              label="Right threshold"
              value={thresholds.right}
              min={MIN_SWIPE_THRESHOLD}
              max={MAX_SWIPE_THRESHOLD}
              step={REVIEW_THRESHOLD_FINE_STEP}
              onValueChange={(v) =>
                setThreshold("right", snapReviewSwipeThreshold(v))
              }
              formatValue={(v) => `${v * 2}%`}
            />
            <SliderField
              id={`${idPrefix}up-threshold`}
              label="Up threshold"
              value={thresholds.up}
              min={MIN_SWIPE_THRESHOLD}
              max={MAX_SWIPE_THRESHOLD}
              step={REVIEW_THRESHOLD_FINE_STEP}
              onValueChange={(v) =>
                setThreshold("up", snapReviewSwipeThreshold(v))
              }
              formatValue={(v) => `${v * 2}%`}
            />
            <SliderField
              id={`${idPrefix}down-threshold`}
              label="Down threshold"
              value={thresholds.down}
              min={MIN_SWIPE_THRESHOLD}
              max={MAX_SWIPE_THRESHOLD}
              step={REVIEW_THRESHOLD_FINE_STEP}
              onValueChange={(v) =>
                setThreshold("down", snapReviewSwipeThreshold(v))
              }
              formatValue={(v) => `${v * 2}%`}
            />
          </SettingsGroup>
        </AccordionSection>
      </Accordion>
    </div>
  );
}
