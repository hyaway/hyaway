// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useMemo } from "react";
import {
  IconArchive,
  IconBan,
  IconEye,
  IconEyeOff,
  IconFilter,
  IconFilterFilled,
  IconMail,
  IconRestore,
  IconTrash,
} from "@tabler/icons-react";
import {
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import {
  getEffectiveDefaultHiddenStatuses,
  useDefaultGalleryHiddenStatuses,
  useGalleryFilterActions,
  useGalleryHiddenStatuses,
  useHasGalleryFilterOverride,
} from "@/stores/gallery-filter-store";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { FileStatusFilter } from "@/stores/gallery-filter-store";
import type { ComponentType, SVGProps } from "react";

export interface StatusFilterOption {
  value: FileStatusFilter;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const STATUS_FILTER_OPTIONS: ReadonlyArray<StatusFilterOption> = [
  { value: "inbox", label: "Inbox", icon: IconMail },
  { value: "archived", label: "Archived", icon: IconArchive },
  { value: "trashed", label: "Trashed", icon: IconTrash },
  { value: "deleted", label: "Permanently deleted", icon: IconBan },
];

export function ThumbnailGalleryFilterSubmenu({
  viewKey,
}: {
  viewKey: string;
}) {
  const hiddenStatuses = useGalleryHiddenStatuses(viewKey);
  const defaultHiddenStatuses = useDefaultGalleryHiddenStatuses();
  const hasOverride = useHasGalleryFilterOverride(viewKey);
  const {
    toggleStatusVisible,
    showAllStatuses,
    hideAllStatuses,
    resetViewToDefault,
  } = useGalleryFilterActions();

  const hiddenCount = hiddenStatuses.length;
  const shownCount = STATUS_FILTER_OPTIONS.length - hiddenCount;
  const effectiveDefault = getEffectiveDefaultHiddenStatuses(
    defaultHiddenStatuses,
    viewKey,
  );
  const hasCustomDefault = effectiveDefault.length > 0;
  const TriggerIcon = hiddenCount > 0 ? IconFilterFilled : IconFilter;

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <TriggerIcon aria-hidden="true" />
        <span>
          {hiddenCount > 0
            ? `Show files (${shownCount}/${STATUS_FILTER_OPTIONS.length})`
            : "Show files"}
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-52">
        <DropdownMenuGroup>
          {STATUS_FILTER_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuCheckboxItem
              key={value}
              checked={!hiddenStatuses.includes(value)}
              closeOnClick={false}
              onCheckedChange={() => toggleStatusVisible(viewKey, value)}
            >
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {hiddenCount === 0 ? (
          <DropdownMenuItem
            closeOnClick={false}
            onClick={() => hideAllStatuses(viewKey)}
          >
            <IconEyeOff className="size-4" aria-hidden="true" />
            Hide all
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem
            closeOnClick={false}
            onClick={() => showAllStatuses(viewKey)}
          >
            <IconEye className="size-4" aria-hidden="true" />
            Show all
          </DropdownMenuItem>
        )}
        {hasCustomDefault && (
          <DropdownMenuItem
            closeOnClick={false}
            disabled={!hasOverride}
            onClick={() => resetViewToDefault(viewKey)}
          >
            <IconRestore className="size-4" aria-hidden="true" />
            Reset to default
          </DropdownMenuItem>
        )}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

export function useGalleryFilterFooterAction(
  viewKey: string | undefined,
  enabled: boolean,
): FloatingFooterAction | null {
  return useMemo(() => {
    if (!viewKey || !enabled) return null;
    return {
      id: "gallery-status-filter",
      label: "Show files",
      icon: IconFilter,
      onClick: () => {},
      overflowOnly: true,
      renderOverflow: () => <ThumbnailGalleryFilterSubmenu viewKey={viewKey} />,
    };
  }, [viewKey, enabled]);
}
