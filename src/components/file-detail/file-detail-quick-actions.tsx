// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useRef, useState } from "react";
import { IconBolt, IconBoltFilled } from "@tabler/icons-react";
import type { ReactNode } from "react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { QuickAction } from "@/lib/quick-actions";
import {
  FileActionsProvider,
  useFileItemActions,
} from "@/components/file-actions/file-action-executor";
import { FileQuickActionItem } from "@/components/file-actions/file-quick-action-item";
import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuContent,
} from "@/components/ui-primitives/context-menu";
import { Button } from "@/components/ui-primitives/button";
import { toggleVariants } from "@/components/ui-primitives/toggle";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useQuickActionButtons } from "@/stores/quick-actions-store";

const UNSUPPORTED_FILE_DETAIL_ACTIONS: ReadonlyArray<QuickAction["type"]> = [
  "open",
  "hideFromView",
];

function useFileDetailQuickActionButtons() {
  return useQuickActionButtons().filter(
    ({ action }) => !UNSUPPORTED_FILE_DETAIL_ACTIONS.includes(action.type),
  );
}

export function FileDetailActionsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const buttons = useFileDetailQuickActionButtons();
  return (
    <FileActionsProvider
      readMetadata={getCachedSingleFileMetadata}
      actionTypes={buttons.map(({ action }) => action.type)}
    >
      {children}
    </FileActionsProvider>
  );
}

function QuickActionItems({ data }: { data: FileMetadata }) {
  const buttons = useFileDetailQuickActionButtons();
  const { getCommand } = useFileItemActions(data, true);

  return buttons.map(({ id, action }) => (
    <FileQuickActionItem
      key={id}
      action={action}
      item={data}
      getCommand={getCommand}
    />
  ));
}

export function FileDetailQuickActions({ data }: { data: FileMetadata }) {
  const buttons = useFileDetailQuickActionButtons();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  if (buttons.length === 0) return null;

  const Icon = open ? IconBoltFilled : IconBolt;
  return (
    <ContextMenu open={open} onOpenChange={setOpen}>
      <ContextMenuButtonTrigger
        render={
          <Button
            ref={triggerRef}
            variant="outline"
            className={toggleVariants({
              variant: "outline",
              size: "sm",
              className: "hover:bg-accent hover:text-accent-foreground",
            })}
            aria-label="Quick actions"
            title="Quick actions"
            onClick={(event) => event.stopPropagation()}
          />
        }
      >
        <Icon className="size-4" />
      </ContextMenuButtonTrigger>
      <ContextMenuContent
        anchor={triggerRef}
        side="top"
        align="end"
        className="bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {open && <QuickActionItems data={data} />}
      </ContextMenuContent>
    </ContextMenu>
  );
}
