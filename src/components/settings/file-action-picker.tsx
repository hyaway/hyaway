// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconBolt, IconCircleOff, IconList } from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { Icon } from "@tabler/icons-react";
import type { QuickAction } from "@/lib/quick-actions";
import {
  QUICK_ACTION_DEFINITIONS,
  isQuickActionType,
} from "@/lib/quick-actions";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui-primitives/select";

type FileActionChoice =
  | QuickAction
  | { type: "none" }
  | { type: "contextMenu" }
  | { type: "quickActions" };

const DEFINITIONS = {
  ...QUICK_ACTION_DEFINITIONS,
  none: { label: "No action", icon: IconCircleOff },
  contextMenu: { label: "Open context menu", icon: IconList },
  quickActions: { label: "Open quick actions", icon: IconBolt },
};

const GROUPS = [
  { label: "General", actions: ["none", "contextMenu", "quickActions"] },
  { label: "Ratings & tags", actions: ["rating", "ratingMenu", "tag"] },
  {
    label: "File management",
    actions: ["archive", "trash", "scratchpad", "hideFromView"],
  },
  {
    label: "Open & download",
    actions: [
      "open",
      "openInNewTab",
      "openOriginal",
      "openThumbnail",
      "download",
    ],
  },
] as const satisfies ReadonlyArray<{
  label: string;
  actions: ReadonlyArray<FileActionChoice["type"]>;
}>;

export function FileActionPicker({
  id,
  label,
  action,
  onChange,
  quickOnly = false,
  unassignedLabel = "No action",
  unassignedIcon = IconCircleOff,
  placeholder,
}: {
  id: string;
  label: string;
  action: FileActionChoice | null;
  onChange: (action: FileActionChoice) => void;
  quickOnly?: boolean;
  unassignedLabel?: string;
  unassignedIcon?: Icon;
  placeholder?: ReactNode;
}) {
  const definition = action ? DEFINITIONS[action.type] : undefined;
  const SelectedIcon =
    action?.type === "none" ? unassignedIcon : definition?.icon;

  return (
    <Select
      value={action?.type ?? null}
      onValueChange={(value) => {
        if (
          value === "none" ||
          value === "contextMenu" ||
          value === "quickActions" ||
          isQuickActionType(value)
        ) {
          onChange({ type: value });
        }
      }}
    >
      <SelectTrigger id={id} aria-label={label} className="w-full">
        <SelectValue placeholder={placeholder}>
          {SelectedIcon && definition ? (
            <>
              <SelectedIcon />
              {action?.type === "none" ? unassignedLabel : definition.label}
            </>
          ) : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {GROUPS.map(({ label: groupLabel, actions }) => {
          const options = actions.filter(
            (type) => !quickOnly || isQuickActionType(type),
          );
          if (options.length === 0) return null;
          return (
            <SelectGroup key={groupLabel}>
              <SelectLabel>{groupLabel}</SelectLabel>
              {options.map((type) => {
                const option = DEFINITIONS[type];
                const OptionIcon =
                  type === "none" ? unassignedIcon : option.icon;
                return (
                  <SelectItem key={type} value={type}>
                    <OptionIcon />
                    {type === "none" ? unassignedLabel : option.label}
                  </SelectItem>
                );
              })}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
