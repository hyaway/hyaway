// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconBolt,
  IconCircleOff,
  IconExternalLink,
  IconFiles,
  IconList,
  IconSelector,
  IconTag,
} from "@tabler/icons-react";
import {
  QUICK_ACTION_DEFINITIONS,
  isQuickActionType,
} from "@/lib/quick-actions";
import { useIsStandalonePwa } from "@/hooks/use-is-standalone-pwa";
import { Button } from "@/components/ui-primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";
import type { Icon } from "@tabler/icons-react";
import type { QuickAction } from "@/lib/quick-actions";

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
  {
    label: "General",
    icon: IconList,
    actions: ["none", "contextMenu", "quickActions"],
  },
  {
    label: "Ratings & tags",
    icon: IconTag,
    actions: [
      "rating",
      "ratingMenu",
      "tag",
      "showTags",
      "tagSearch",
      "similarSearch",
    ],
  },
  {
    label: "File management",
    icon: IconFiles,
    actions: ["archive", "trash", "scratchpad", "hideFromView"],
  },
  {
    label: "Open & download",
    icon: IconExternalLink,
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
  icon: Icon;
  actions: ReadonlyArray<FileActionChoice["type"]>;
}>;

export function FileActionPicker({
  id,
  label,
  action,
  onChange,
  mode,
  unassignedLabel = "No action",
  unassignedIcon = IconCircleOff,
  placeholder,
}: {
  id: string;
  label: string;
  action: FileActionChoice | null;
  onChange: (action: FileActionChoice) => void;
  mode: "quick" | "primary" | "secondary";
  unassignedLabel?: string;
  unassignedIcon?: Icon;
  placeholder?: ReactNode;
}) {
  const isStandalonePwa = useIsStandalonePwa();
  const definition = action ? DEFINITIONS[action.type] : undefined;
  const SelectedIcon =
    action?.type === "none" ? unassignedIcon : definition?.icon;
  const selectedContent =
    SelectedIcon && definition ? (
      <>
        <SelectedIcon />
        {action?.type === "none" ? unassignedLabel : definition.label}
      </>
    ) : undefined;
  const handleValueChange = (value: string | null) => {
    if (
      value === "none" ||
      value === "contextMenu" ||
      value === "quickActions" ||
      isQuickActionType(value)
    ) {
      onChange(
        value === "tagSearch"
          ? { type: value, combinator: "or" }
          : value === "similarSearch"
            ? { type: value, distance: 4 }
            : { type: value },
      );
    }
  };

  const topLevelActions: ReadonlyArray<FileActionChoice["type"]> =
    mode === "quick"
      ? []
      : mode === "primary"
        ? ["open", "none"]
        : ["contextMenu", "quickActions", "none"];
  const renderChoices = (options: ReadonlyArray<FileActionChoice["type"]>) => (
    <DropdownMenuRadioGroup
      value={action?.type ?? ""}
      onValueChange={handleValueChange}
    >
      {options.map((type) => {
        const option = DEFINITIONS[type];
        const OptionIcon = type === "none" ? unassignedIcon : option.icon;
        return (
          <DropdownMenuRadioItem key={type} value={type} closeOnClick>
            <OptionIcon className="size-5" />
            {type === "none" ? unassignedLabel : option.label}
          </DropdownMenuRadioItem>
        );
      })}
    </DropdownMenuRadioGroup>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            id={id}
            aria-label={label}
            variant="outline"
            size="sm"
            className="bg-input/30 w-full justify-between font-normal [&_svg:not([class*='size-'])]:size-4"
          />
        }
      >
        <span
          className={cn(
            "flex min-w-0 items-center gap-1.5 truncate",
            !action && "text-muted-foreground",
          )}
        >
          {selectedContent ?? placeholder}
        </span>
        <IconSelector className="text-muted-foreground size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {topLevelActions.length > 0 && (
          <>
            {renderChoices(topLevelActions)}
            <DropdownMenuSeparator />
          </>
        )}
        {GROUPS.map(({ label: groupLabel, icon: GroupIcon, actions }) => {
          const options = actions.filter(
            (type) =>
              (!isStandalonePwa || type !== "openInNewTab") &&
              (mode !== "quick" || isQuickActionType(type)) &&
              ((mode === "primary" && type === "open") ||
                !topLevelActions.includes(type)),
          );
          if (options.length === 0) return null;
          return (
            <DropdownMenuSub key={groupLabel}>
              <DropdownMenuSubTrigger>
                <GroupIcon className="size-5" />
                {groupLabel}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {renderChoices(options)}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
