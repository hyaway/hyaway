// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState } from "react";
import { useMediaPlayer } from "@vidstack/react";
import { IconBolt, IconBoltFilled } from "@tabler/icons-react";
import { ContextMenuContent } from "@/components/ui-primitives/context-menu";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { Button } from "@/components/ui-primitives/button";
import { toggleVariants } from "@/components/ui-primitives/toggle";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSidebarStoreActions } from "@/stores/sidebar-store";
import { FileQuickActionItem } from "./file-quick-action-item";
import { useFileItemActions } from "./file-action-executor";
import type { FileOpenAction } from "./file-open-action";
import type { QuickActionButton } from "@/lib/quick-actions";
import type { FileItemActionData } from "./file-action-executor";

function KeepVidstackControlsVisible({ menuOpen }: { menuOpen: boolean }) {
  const player = useMediaPlayer();
  useEffect(() => {
    if (!menuOpen || !player) return;
    player.controls.pause();
    return () => player.controls.resume();
  }, [menuOpen, player]);
  return null;
}

function QuickActionItems({
  data,
  buttons,
  fileLink,
  tagsPresentation,
}: {
  data: FileItemActionData;
  buttons: ReadonlyArray<QuickActionButton>;
  fileLink?: FileOpenAction;
  tagsPresentation: "sheet" | "sidebar" | "mobile-sidebar";
}) {
  const isMobile = useIsMobile();
  const { setDesktopOpen, setMobileOpen } = useSidebarStoreActions();
  const openTagsSidebar = () => {
    if (isMobile || tagsPresentation === "mobile-sidebar")
      setMobileOpen("right", true);
    else setDesktopOpen("right", true);
  };
  const { getCommand } = useFileItemActions(
    data,
    true,
    tagsPresentation === "sheet" ? undefined : openTagsSidebar,
  );
  return buttons.map(({ id, action }) => (
    <FileQuickActionItem
      key={id}
      action={action}
      item={data}
      getCommand={getCommand}
      fileLink={fileLink}
    />
  ));
}

export function FileQuickActionsMenu({
  data,
  buttons,
  fileLink,
  tagsPresentation = "sheet",
  variant = "outline",
  className,
}: {
  data: FileItemActionData;
  buttons: ReadonlyArray<QuickActionButton>;
  fileLink?: FileOpenAction;
  tagsPresentation?: "sheet" | "sidebar" | "mobile-sidebar";
  variant?: "outline" | "muted" | "vidstack";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const playerAnchorRef = useRef<HTMLSpanElement>(null);
  if (buttons.length === 0) return null;

  const Icon = open ? IconBoltFilled : IconBolt;
  const trigger = (
    <DropdownMenuTrigger
      ref={triggerRef}
      aria-label="Quick actions"
      title="Quick actions"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      render={
        variant === "vidstack" ? (
          <button type="button" className={cn("vds-button", className)} />
        ) : (
          <Button
            variant={variant === "outline" ? "outline" : "ghost"}
            className={toggleVariants({
              variant,
              size: "sm",
              className: cn(
                variant === "outline"
                  ? "hover:bg-accent hover:text-accent-foreground"
                  : "border-0",
                className,
              ),
            })}
          />
        )
      }
    >
      <Icon
        aria-hidden="true"
        className={variant === "vidstack" ? "size-6.5" : "size-4"}
      />
    </DropdownMenuTrigger>
  );
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      {variant === "vidstack" ? (
        <>
          <KeepVidstackControlsVisible menuOpen={open} />
          <span ref={playerAnchorRef} className="inline-flex">
            {trigger}
          </span>
        </>
      ) : (
        trigger
      )}
      <ContextMenuContent
        anchor={variant === "vidstack" ? playerAnchorRef : triggerRef}
        side="top"
        align="end"
        className="bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {open && (
          <QuickActionItems
            data={data}
            buttons={buttons}
            fileLink={fileLink}
            tagsPresentation={tagsPresentation}
          />
        )}
      </ContextMenuContent>
    </DropdownMenu>
  );
}
