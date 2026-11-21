// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState } from "react";
import { selectControls, usePlayer } from "@videojs/react";
import { IconBolt, IconBoltFilled } from "@tabler/icons-react";
import { Button as PlayerButton } from "@/components/videojs/video/shared/button";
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

function KeepPlayerControlsVisible({ menuOpen }: { menuOpen: boolean }) {
  const controls = usePlayer(selectControls);
  const requestControlsLock = controls?.requestControlsLock;
  useEffect(() => {
    if (!menuOpen || !requestControlsLock) return;
    return requestControlsLock();
  }, [menuOpen, requestControlsLock]);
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
  variant?: "outline" | "muted" | "player";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const playerAnchorRef = useRef<HTMLSpanElement>(null);
  if (buttons.length === 0) return null;

  const Icon = open || variant === "player" ? IconBoltFilled : IconBolt;
  const trigger = (
    <DropdownMenuTrigger
      ref={triggerRef}
      aria-label="Quick actions"
      title="Quick actions"
      onPointerDown={(event) => event.stopPropagation()}
      onPointerUp={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      render={
        variant === "player" ? (
          <PlayerButton type="button" className={className} />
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
        className={variant === "player" ? "size-media-icon" : "size-4"}
      />
    </DropdownMenuTrigger>
  );
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      {variant === "player" ? (
        <>
          <KeepPlayerControlsVisible menuOpen={open} />
          <span ref={playerAnchorRef} className="inline-flex">
            {trigger}
          </span>
        </>
      ) : (
        trigger
      )}
      <ContextMenuContent
        anchor={variant === "player" ? playerAnchorRef : triggerRef}
        side="top"
        align={variant === "player" ? "center" : "end"}
        sideOffset={
          variant === "player"
            ? () => {
                const anchor = playerAnchorRef.current;
                const timeline = anchor
                  ?.closest(".media-skin")
                  ?.querySelector(".media-time-slider");
                if (!anchor || !timeline) return 0;
                return (
                  Math.max(
                    0,
                    anchor.getBoundingClientRect().top -
                      timeline.getBoundingClientRect().top,
                  ) + 4
                );
              }
            : undefined
        }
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
