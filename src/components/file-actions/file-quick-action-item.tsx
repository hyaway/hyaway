// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Link } from "@tanstack/react-router";
import { IconExternalLink, IconPhoto } from "@tabler/icons-react";
import { FileRatingsMenuContent } from "./file-ratings-menu-content";
import { FileCommandIcon } from "./file-rating-action";
import type {
  FileCommand,
  FileItemActionData,
  FileItemActions,
} from "./file-action-executor";
import type { QuickAction } from "@/lib/quick-actions";
import type { LinkOptions } from "@tanstack/react-router";
import { ContextMenuItem } from "@/components/ui-primitives/context-menu";

export function FileCommandMenuItem({ action }: { action: FileCommand }) {
  return (
    <ContextMenuItem
      onClick={action.disabled ? undefined : action.onClick}
      variant={action.variant}
      disabled={action.disabled}
      aria-description={action.disabledReason}
      title={action.disabledReason}
    >
      <FileCommandIcon command={action} />
      {action.label}
      {action.external && <IconExternalLink className="ml-auto opacity-50" />}
    </ContextMenuItem>
  );
}

export function FileQuickActionItem({
  action,
  getCommand,
  fileLink,
  item,
}: {
  action: QuickAction;
  getCommand: FileItemActions["getCommand"];
  fileLink?: LinkOptions;
  item: FileItemActionData;
}) {
  if (action.type === "ratingMenu") {
    return (
      <FileRatingsMenuContent
        item={item}
        serviceKey={action.serviceKey ?? ""}
      />
    );
  }
  if (action.type === "open") {
    if (!fileLink) return null;
    return (
      <ContextMenuItem
        render={<Link to={fileLink.to} params={fileLink.params} />}
      >
        <IconPhoto />
        Open file
      </ContextMenuItem>
    );
  }
  return <FileCommandMenuItem action={getCommand(action)} />;
}
