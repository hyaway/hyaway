// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconArchive,
  IconArrowBackUp,
  IconArrowDown,
  IconArrowLeft,
  IconArrowRight,
  IconArrowUp,
  IconPlayerTrackNext,
  IconTrash,
} from "@tabler/icons-react";
import {
  DEFAULT_SWIPE_BINDINGS,
  isReviewSwipeBindingModified,
  useReviewSettingsActions,
  useReviewSwipeBinding,
} from "@/stores/review-settings-store";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import { SettingsResetButton } from "@/components/settings/settings-ui";
import { SwipeRatingActionsEditor } from "./swipe-rating-actions-editor";
import { SwipeTagActionsEditor } from "./swipe-tag-actions-editor";
import type { ComponentType } from "react";
import type {
  ReviewFileAction,
  SwipeDirection,
} from "@/stores/review-settings-store";

const DIRECTION_CONFIG: Record<
  SwipeDirection,
  {
    label: string;
    icon: ComponentType<{ className?: string }>;
  }
> = {
  left: { label: "Swipe Left", icon: IconArrowLeft },
  right: { label: "Swipe Right", icon: IconArrowRight },
  up: { label: "Swipe Up", icon: IconArrowUp },
  down: { label: "Swipe Down", icon: IconArrowDown },
};

const PRIMARY_ACTIONS: Array<{
  value: ReviewFileAction;
  label: string;
  icon: ComponentType<{ className?: string }>;
}> = [
  { value: "archive", label: "Archive", icon: IconArchive },
  { value: "trash", label: "Trash", icon: IconTrash },
  { value: "skip", label: "Skip", icon: IconPlayerTrackNext },
  { value: "undo", label: "Undo", icon: IconArrowBackUp },
];

interface DirectionBindingEditorProps {
  direction: SwipeDirection;
}

export function DirectionBindingEditor({
  direction,
}: DirectionBindingEditorProps) {
  const binding = useReviewSwipeBinding(direction);
  const { setBinding } = useReviewSettingsActions();
  const config = DIRECTION_CONFIG[direction];
  const DirectionIcon = config.icon;
  const isModified = isReviewSwipeBindingModified(direction, binding);

  const handleBindingChange = (nextBinding: typeof binding) => {
    setBinding(direction, nextBinding);
  };

  const handleReset = () => {
    setBinding(direction, DEFAULT_SWIPE_BINDINGS[direction]);
  };

  const handlePrimaryActionChange = (value: Array<string>) => {
    const primaryAction = value[0] as ReviewFileAction | undefined;
    if (!primaryAction) {
      return;
    }

    handleBindingChange({
      ...binding,
      fileAction: primaryAction,
      ...(primaryAction === "undo" ? { secondaryActions: undefined } : {}),
    });
  };

  return (
    <section
      aria-label={config.label}
      className="@container/swipe flex min-w-0 flex-col gap-3 rounded-lg border p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-base font-semibold">
          <span className="bg-muted text-foreground flex size-9 shrink-0 items-center justify-center rounded-md">
            <DirectionIcon className="size-6 stroke-[2.5]" />
          </span>
          {config.label}
        </h4>
        {isModified && (
          <SettingsResetButton
            onReset={handleReset}
            label={`Reset ${config.label}`}
          />
        )}
      </div>
      <ToggleGroup
        aria-label={`${config.label} primary action`}
        value={[binding.fileAction]}
        onValueChange={handlePrimaryActionChange}
        variant="outline"
        size="sm"
        className="flex-wrap justify-start"
      >
        {PRIMARY_ACTIONS.map(({ value, label, icon: Icon }) => (
          <ToggleGroupItem key={value} value={value} aria-label={label}>
            <Icon className="hidden size-4 @sm/swipe:block" />
            <span>{label}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-3">
        <span className="bg-border order-1 h-px basis-full" />
        {binding.fileAction === "undo" ? (
          <p className="text-muted-foreground order-last py-2 text-sm">
            Reverts the previous review decision, including tag and rating
            changes.
          </p>
        ) : (
          <>
            <SwipeTagActionsEditor
              binding={binding}
              onBindingChange={handleBindingChange}
            />
            <SwipeRatingActionsEditor
              binding={binding}
              onBindingChange={handleBindingChange}
            />
          </>
        )}
      </div>
    </section>
  );
}
