// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  SWIPE_DIRECTIONS,
  useActiveReviewBindingProfileId,
} from "@/stores/review-settings-store";
import { cn } from "@/lib/utils";
import { BindingProfileControls } from "./binding-profile-controls";
import { DirectionBindingEditor } from "./direction-binding-editor";

// #region Main Component

export interface SwipeBindingsConfigProps {
  className?: string;
  /** When true, shows the section header with title and description */
  showHeader?: boolean;
  /** When true, disables all interactive elements */
  disabled?: boolean;
}

/**
 * Configuration UI for swipe direction bindings.
 * Allows setting a primary action and optional secondary actions for each swipe direction.
 */
export function SwipeBindingsConfig({
  className,
  showHeader = true,
  disabled = false,
}: SwipeBindingsConfigProps) {
  const profileId = useActiveReviewBindingProfileId();
  return (
    <div
      inert={disabled}
      className={cn(
        "flex w-full min-w-0 flex-col gap-4",
        disabled && "opacity-60",
        className,
      )}
    >
      {showHeader && (
        <div className="flex items-start gap-2">
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-semibold">Swipe Actions</h3>
            <p className="text-muted-foreground text-sm">
              Configure what happens when you swipe in each direction.
            </p>
          </div>
        </div>
      )}

      <BindingProfileControls disabled={disabled} />

      <div
        key={`${profileId}-${disabled}`}
        className="grid min-w-0 grid-cols-1 gap-x-3 gap-y-4 @min-[100rem]/setup:grid-cols-2"
      >
        {SWIPE_DIRECTIONS.map((direction) => (
          <DirectionBindingEditor key={direction} direction={direction} />
        ))}
      </div>
    </div>
  );
}

// #endregion
