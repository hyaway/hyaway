// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { IconDots } from "@tabler/icons-react";
import { THUMBNAIL_ACTION_DEFINITIONS } from "./thumbnail-action-definitions";
import { getThumbnailActionLayout } from "./thumbnail-action-layout";
import type { ThumbnailItemActions } from "./thumbnail-action-executor";

import type { ComponentProps, ReactNode } from "react";
import type { LinkOptions } from "@tanstack/react-router";
import type {
  ThumbnailAction,
  ThumbnailActionButton,
  ThumbnailCommandAction,
  ThumbnailPopupAction,
} from "@/stores/thumbnail-interaction-settings-store";

import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";
import { Button } from "@/components/ui-primitives/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { cn } from "@/lib/utils";

const DEFAULT_PRIMARY_ACTION: ThumbnailAction = { type: "open" };
const DEFAULT_SECONDARY_ACTION: ThumbnailAction = { type: "contextMenu" };
const EMPTY_BUTTONS: Array<ThumbnailActionButton> = [];

interface ThumbnailGalleryItemFrameProps extends ComponentProps<"div"> {
  menuOpen?: boolean;
}

export function ThumbnailGalleryItemFrame({
  menuOpen = false,
  className,
  ...props
}: ThumbnailGalleryItemFrameProps) {
  return (
    <div
      data-menu-open={menuOpen ? "" : undefined}
      className={cn("group relative h-full w-full", className)}
      {...props}
    />
  );
}

interface ThumbnailGalleryItemPrimaryActionProps {
  fileLink: LinkOptions;
  width: number;
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  contextMenu?: (anchor: Element | undefined) => ReactNode;
  ratingsMenu?: (anchor: Element | undefined) => ReactNode;
  primaryAction?: ThumbnailAction;
  commands?: ThumbnailItemActions;
  buttons?: Array<ThumbnailActionButton>;
  buttonDisplay?: "responsive" | "menu";
  buttonsClassName?: string;
  secondaryAction?: ThumbnailAction;
  onMenuOpenChange?: (open: boolean) => void;
}

export function ThumbnailGalleryItemPrimaryAction({
  fileLink,
  width,
  itemIndex,
  tabIndex,
  setFocusTarget,
  onFocus,
  className,
  contextMenu,
  ratingsMenu,
  primaryAction = DEFAULT_PRIMARY_ACTION,
  commands,
  buttons = EMPTY_BUTTONS,
  buttonDisplay = "responsive",
  buttonsClassName,
  secondaryAction = DEFAULT_SECONDARY_ACTION,
  onMenuOpenChange,
  "aria-label": ariaLabel,
}: ThumbnailGalleryItemPrimaryActionProps) {
  const navigate = useNavigate();
  const primaryRef = useRef<HTMLElement | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<Element>();
  const [popupKind, setPopupKind] =
    useState<ThumbnailPopupAction["type"]>("contextMenu");
  const [overflowOpen, setOverflowOpen] = useState(false);
  const { visibleButtons, overflowButtons, showOverflow } =
    getThumbnailActionLayout(buttons, width, buttonDisplay);
  // Removing an open trigger on resize does not emit a menu close event.
  useEffect(() => {
    if (overflowOpen && !showOverflow) {
      setOverflowOpen(false);
      onMenuOpenChange?.(false);
      primaryRef.current?.focus({ preventScroll: true });
    }
  }, [overflowOpen, showOverflow, onMenuOpenChange]);
  const setPrimaryRef = useCallback(
    (element: HTMLElement | null) => {
      primaryRef.current = element;
      setFocusTarget?.(element, itemIndex);
    },
    [itemIndex, setFocusTarget],
  );

  const primaryProps = {
    ref: setPrimaryRef,
    className: cn("absolute inset-0 z-10 outline-hidden", className),
    tabIndex,
    "aria-label": ariaLabel,
    onFocus: () => onFocus?.(itemIndex),
  };
  let primary: ReactNode;
  switch (primaryAction.type) {
    case "none":
      primary = (
        <button
          {...primaryProps}
          type="button"
          aria-disabled="true"
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
        />
      );
      break;
    case "open":
      primary = (
        <Link {...primaryProps} to={fileLink.to} params={fileLink.params} />
      );
      break;
    case "contextMenu":
    case "ratings":
      primary = (
        <ContextMenuButtonTrigger
          {...primaryProps}
          data-thumbnail-menu={primaryAction.type}
          aria-description={
            THUMBNAIL_ACTION_DEFINITIONS[primaryAction.type].label
          }
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
        />
      );
      break;
    default: {
      const command = getThumbnailCommand(primaryAction, commands);
      primary = (
        <button
          {...primaryProps}
          type="button"
          aria-disabled={command.disabled}
          aria-description={command.disabledReason ?? command.label}
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
          onClick={command.onClick}
        />
      );
      break;
    }
  }

  const content = (
    <>
      {primary}
      {(visibleButtons.length > 0 || showOverflow) && (
        <ThumbnailGalleryItemInteractionLayer>
          <div
            className={cn(
              "absolute right-1 bottom-1 left-1 flex justify-end gap-1",
              buttonsClassName,
            )}
          >
            {visibleButtons.map(({ id, action }) => (
              <ThumbnailActionButton
                key={id}
                action={action}
                commands={commands}
                fileLink={fileLink}
                fileLabel={ariaLabel}
                tabIndex={tabIndex}
                onFocus={() => onFocus?.(itemIndex)}
              />
            ))}
            {showOverflow && (
              <DropdownMenu
                modal={false}
                open={overflowOpen}
                onOpenChange={(open) => {
                  setOverflowOpen(open);
                  onMenuOpenChange?.(open);
                }}
              >
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size="icon"
                      className="bg-card/80 pointer-events-auto opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
                    />
                  }
                  aria-label={`More actions for ${ariaLabel}`}
                  tabIndex={tabIndex}
                  onFocus={() => onFocus?.(itemIndex)}
                >
                  <IconDots className="size-5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  side="top"
                  showBackdrop={false}
                  onContextMenu={(event) => event.stopPropagation()}
                  className="bg-popover/95 supports-backdrop-filter:bg-popover/75 w-auto backdrop-blur-sm"
                >
                  {overflowButtons.map(({ id, action }) => (
                    <ThumbnailOverflowAction
                      key={id}
                      action={action}
                      commands={commands}
                      fileLink={fileLink}
                      contextMenu={contextMenu}
                      ratingsMenu={ratingsMenu}
                    />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </ThumbnailGalleryItemInteractionLayer>
      )}
    </>
  );

  let secondaryContent = content;
  switch (secondaryAction.type) {
    case "none":
      break;
    case "open":
      secondaryContent = (
        <div
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void navigate({ to: fileLink.to, params: fileLink.params });
          }}
        >
          {content}
        </div>
      );
      break;
    case "contextMenu":
    case "ratings":
      if (contextMenu || ratingsMenu)
        secondaryContent = <ContextMenuTrigger>{content}</ContextMenuTrigger>;
      break;
    default: {
      const command = getThumbnailCommand(secondaryAction, commands);
      secondaryContent = (
        <div
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            command.onClick();
          }}
        >
          {content}
        </div>
      );
      break;
    }
  }

  if (!contextMenu && !ratingsMenu) return secondaryContent;
  const popupContent = {
    contextMenu,
    ratings: ratingsMenu,
  } satisfies Record<
    ThumbnailPopupAction["type"],
    ((anchor: Element | undefined) => ReactNode) | undefined
  >;
  const popup = popupContent[popupKind];

  return (
    <ContextMenu
      onOpenChange={(open, details) => {
        if (open) {
          setMenuAnchor(details.trigger);
          const kind =
            details.trigger?.getAttribute("data-thumbnail-menu") ??
            secondaryAction.type;
          setPopupKind(kind === "ratings" ? "ratings" : "contextMenu");
        }
        onMenuOpenChange?.(open);
      }}
    >
      {secondaryContent}
      {popup?.(menuAnchor)}
    </ContextMenu>
  );
}

function ThumbnailActionButton({
  action,
  commands,
  fileLink,
  fileLabel,
  tabIndex,
  onFocus,
}: {
  action: ThumbnailAction;
  commands?: ThumbnailItemActions;
  fileLink: LinkOptions;
  fileLabel: string;
  tabIndex: number;
  onFocus: () => void;
}) {
  const { icon: ActionIcon, label } = THUMBNAIL_ACTION_DEFINITIONS[action.type];
  const buttonProps = {
    variant: "ghost",
    size: "icon",
    className:
      "bg-card/80 pointer-events-auto opacity-50 transition-opacity hover:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100",
    "aria-label": `${label} for ${fileLabel}`,
    tabIndex,
    onFocus,
  } satisfies ComponentProps<typeof Button>;

  switch (action.type) {
    case "none":
      return null;
    case "open":
      return (
        <Button
          {...buttonProps}
          nativeButton={false}
          role="link"
          render={<Link to={fileLink.to} params={fileLink.params} />}
        >
          <ActionIcon className="size-5" />
        </Button>
      );
    case "contextMenu":
    case "ratings":
      return (
        <ContextMenuButtonTrigger
          data-thumbnail-menu={action.type}
          render={<Button {...buttonProps} />}
        >
          <ActionIcon className="size-5" />
        </ContextMenuButtonTrigger>
      );
    default: {
      const command = getThumbnailCommand(action, commands);
      return (
        <Button
          {...buttonProps}
          variant={command.variant === "destructive" ? "destructive" : "ghost"}
          aria-label={`${command.label} for ${fileLabel}`}
          aria-description={command.disabledReason}
          title={command.disabledReason ?? command.label}
          disabled={command.disabled}
          onClick={command.onClick}
        >
          <command.icon className="size-5" />
        </Button>
      );
    }
  }
}

function ThumbnailOverflowAction({
  action,
  commands,
  fileLink,
  contextMenu,
  ratingsMenu,
}: {
  action: ThumbnailAction;
  commands?: ThumbnailItemActions;
  fileLink: LinkOptions;
  contextMenu?: (anchor: Element | undefined) => ReactNode;
  ratingsMenu?: (anchor: Element | undefined) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { icon: ActionIcon, label } = THUMBNAIL_ACTION_DEFINITIONS[action.type];

  switch (action.type) {
    case "none":
      return null;
    case "open":
      return (
        <DropdownMenuItem
          render={<Link to={fileLink.to} params={fileLink.params} />}
        >
          <ActionIcon />
          {label}
        </DropdownMenuItem>
      );
    case "contextMenu":
    case "ratings": {
      const popupContent = {
        contextMenu,
        ratings: ratingsMenu,
      } satisfies Record<
        ThumbnailPopupAction["type"],
        ((anchor: Element | undefined) => ReactNode) | undefined
      >;
      const popup = popupContent[action.type];
      if (!popup) throw new Error("Menu action requires menu content");
      return (
        <DropdownMenuSub open={open} onOpenChange={setOpen}>
          <DropdownMenuSubTrigger>
            <ActionIcon />
            {label}
          </DropdownMenuSubTrigger>
          {open && popup(undefined)}
        </DropdownMenuSub>
      );
    }
    default: {
      const command = getThumbnailCommand(action, commands);
      return (
        <DropdownMenuItem
          disabled={command.disabled}
          aria-description={command.disabledReason}
          variant={command.variant}
          onClick={command.onClick}
        >
          <command.icon />
          {command.label}
        </DropdownMenuItem>
      );
    }
  }
}

function getThumbnailCommand(
  action: ThumbnailCommandAction,
  commands: ThumbnailItemActions | undefined,
) {
  if (!commands)
    throw new Error("Thumbnail command requires an item action provider");
  return commands.getCommand(action);
}

type ThumbnailGalleryItemHoverZoom = "surface" | "image";

interface ThumbnailGalleryItemVisualProps extends ComponentProps<"div"> {
  hoverZoom?: ThumbnailGalleryItemHoverZoom;
  menuOpen?: boolean;
}

export function ThumbnailGalleryItemVisual({
  hoverZoom,
  menuOpen = false,
  className,
  ...props
}: ThumbnailGalleryItemVisualProps) {
  return (
    <div
      data-hover-zoom={hoverZoom}
      className={cn(
        "pointer-events-none h-full w-full",
        hoverZoom === "surface" &&
          "pointer-hover:group-hover:scale-(--thumbnail-hover-scale) pointer-hover:group-hover:shadow origin-center transition-[scale] duration-(--gallery-hover-zoom-duration) ease-in-out",
        hoverZoom === "image" &&
          "pointer-hover:group-hover:[&_img]:scale-105 [&_img]:transition-transform [&_img]:duration-(--gallery-hover-zoom-duration) [&_img]:ease-out",
        "group-has-focus-visible:ring-3 group-has-focus-visible:ring-black group-has-focus-visible:ring-offset-3 group-has-focus-visible:ring-offset-white dark:group-has-focus-visible:ring-white dark:group-has-focus-visible:ring-offset-black",
        "group-has-[[data-keyboard-focus-visible]:focus-within]:ring-3 group-has-[[data-keyboard-focus-visible]:focus-within]:ring-black group-has-[[data-keyboard-focus-visible]:focus-within]:ring-offset-3 group-has-[[data-keyboard-focus-visible]:focus-within]:ring-offset-white dark:group-has-[[data-keyboard-focus-visible]:focus-within]:ring-white dark:group-has-[[data-keyboard-focus-visible]:focus-within]:ring-offset-black",
        menuOpen &&
          hoverZoom === "surface" &&
          "pointer-hover:scale-(--thumbnail-hover-scale)",
        menuOpen &&
          "ring-primary-foreground ring-offset-primary ring-0 ring-offset-3",
        className,
      )}
      {...props}
    />
  );
}

export function ThumbnailGalleryItemInteractionLayer({
  children,
  className,
  ...props
}: ComponentProps<"div">) {
  if (children === undefined || children === null) {
    return null;
  }

  return (
    <div
      className={cn("pointer-events-none absolute inset-0 z-20", className)}
      {...props}
    >
      {children}
    </div>
  );
}
