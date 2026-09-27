// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback } from "react";
import { Link } from "@tanstack/react-router";

import type { ComponentProps, ReactNode } from "react";
import type { LinkOptions } from "@tanstack/react-router";

import {
  ContextMenu,
  ContextMenuTrigger,
} from "@/components/ui-primitives/context-menu";
import { cn } from "@/lib/utils";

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

interface ThumbnailGalleryItemPrimaryLinkProps {
  fileLink: LinkOptions;
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  contextMenu?: ReactNode;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
}

export function ThumbnailGalleryItemPrimaryLink({
  fileLink,
  itemIndex,
  tabIndex,
  setFocusTarget,
  onFocus,
  className,
  contextMenu,
  menuOpen,
  onMenuOpenChange,
  "aria-label": ariaLabel,
}: ThumbnailGalleryItemPrimaryLinkProps) {
  const setLinkRef = useCallback(
    (element: HTMLAnchorElement | null) => {
      setFocusTarget?.(element, itemIndex);
    },
    [itemIndex, setFocusTarget],
  );

  const link = (
    <Link
      ref={setLinkRef}
      to={fileLink.to}
      params={fileLink.params}
      className={cn("absolute inset-0 z-10 outline-hidden", className)}
      tabIndex={tabIndex}
      aria-label={ariaLabel}
      onFocus={() => onFocus?.(itemIndex)}
    />
  );

  if (contextMenu === undefined) {
    return link;
  }

  return (
    <ContextMenu open={menuOpen} onOpenChange={onMenuOpenChange}>
      <ContextMenuTrigger>{link}</ContextMenuTrigger>
      {contextMenu}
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
