// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ComponentProps, ReactNode } from "react";
import type { LinkOptions } from "@tanstack/react-router";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import {
  ContextMenu,
  ContextMenuButtonTrigger,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";
import { cn } from "@/lib/utils";

const DEFAULT_PRIMARY_ACTION: ThumbnailAction = { type: "open" };
const DEFAULT_SECONDARY_ACTION: ThumbnailAction = { type: "contextMenu" };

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
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  contextMenu?: (anchor: Element | undefined) => ReactNode;
  primaryAction?: ThumbnailAction;
  secondaryAction?: ThumbnailAction;
  onMenuOpenChange?: (open: boolean) => void;
}

export function ThumbnailGalleryItemPrimaryAction({
  fileLink,
  itemIndex,
  tabIndex,
  setFocusTarget,
  onFocus,
  className,
  contextMenu,
  primaryAction = DEFAULT_PRIMARY_ACTION,
  secondaryAction = DEFAULT_SECONDARY_ACTION,
  onMenuOpenChange,
  "aria-label": ariaLabel,
}: ThumbnailGalleryItemPrimaryActionProps) {
  const navigate = useNavigate();
  const [menuAnchor, setMenuAnchor] = useState<Element>();
  const setPrimaryRef = useCallback(
    (element: HTMLElement | null) => setFocusTarget?.(element, itemIndex),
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
      primary = (
        <ContextMenuButtonTrigger
          {...primaryProps}
          aria-description="Open context menu"
          className={cn(primaryProps.className, "border-0 bg-transparent p-0")}
        />
      );
      break;
    default:
      primaryAction satisfies never;
      throw new Error("Unhandled primary thumbnail action.");
  }
  let content = primary;
  switch (secondaryAction.type) {
    case "none":
      break;
    case "open":
      content = (
        <div
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void navigate({ to: fileLink.to, params: fileLink.params });
          }}
        >
          {primary}
        </div>
      );
      break;
    case "contextMenu":
      if (contextMenu)
        content = <ContextMenuTrigger>{primary}</ContextMenuTrigger>;
      break;
    default:
      secondaryAction satisfies never;
      throw new Error("Unhandled secondary thumbnail action.");
  }
  if (!contextMenu) return content;
  return (
    <ContextMenu
      onOpenChange={(open, details) => {
        if (open) setMenuAnchor(details.trigger);
        onMenuOpenChange?.(open);
      }}
    >
      {content}
      {contextMenu(menuAnchor)}
    </ContextMenu>
  );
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
