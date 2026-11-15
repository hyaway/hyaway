// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import { ThumbnailGalleryRatingsMenu } from "./thumbnail-gallery-ratings-menu";
import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import { ThumbnailItemActionsProvider } from "./thumbnail-item-actions-provider";
import type { ThumbnailItemActionData } from "./use-thumbnail-item-actions";
import type { LinkOptions } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  useThumbnailActionButtons,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";

interface ThumbnailGalleryItemInteractionsProps {
  item: ThumbnailItemActionData;
  fileLink: LinkOptions;
  width: number;
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  hideReviewActions?: boolean;
  hoverZoom?: "surface" | "image";
  visualClassName?: string;
  showFooter?: boolean;
  children: ReactNode;
  onMenuOpenChange?: (open: boolean) => void;
}

export function ThumbnailGalleryItemInteractions({
  item,
  fileLink,
  width,
  itemIndex,
  tabIndex,
  setFocusTarget,
  onFocus,
  "aria-label": ariaLabel,
  className,
  hideReviewActions = false,
  hoverZoom,
  visualClassName,
  showFooter = true,
  children,
  onMenuOpenChange,
}: ThumbnailGalleryItemInteractionsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const primaryAction = useThumbnailPrimaryAction();
  const secondaryAction = useThumbnailSecondaryAction();
  const buttons = useThumbnailActionButtons();
  const actions = [
    primaryAction,
    secondaryAction,
    ...buttons.map(({ action }) => action),
  ];
  const hasContextMenu = actions.some(
    (action) => action.type === "contextMenu",
  );
  const hasRatingsMenu = actions.some((action) => action.type === "ratings");
  const setMenuState = (open: boolean) => {
    setMenuOpen(open);
    onMenuOpenChange?.(open);
  };

  return (
    <ThumbnailItemActionsProvider
      item={item}
      hideReviewActions={hideReviewActions}
    >
      <ThumbnailGalleryItemFrame menuOpen={menuOpen}>
        <ThumbnailGalleryItemPrimaryAction
          fileLink={fileLink}
          width={width}
          itemIndex={itemIndex}
          tabIndex={tabIndex}
          setFocusTarget={setFocusTarget}
          onFocus={onFocus}
          aria-label={ariaLabel}
          className={className}
          primaryAction={primaryAction}
          buttons={buttons}
          buttonsClassName={showFooter ? "bottom-7" : undefined}
          secondaryAction={secondaryAction}
          contextMenu={
            hasContextMenu
              ? (anchor) => (
                  <ThumbnailGalleryItemContextMenu
                    item={item}
                    hideReviewActions={hideReviewActions}
                    anchor={anchor}
                    fileLink={
                      primaryAction.type !== "open" ? fileLink : undefined
                    }
                  />
                )
              : undefined
          }
          ratingsMenu={
            hasRatingsMenu
              ? (anchor) => (
                  <ThumbnailGalleryRatingsMenu item={item} anchor={anchor} />
                )
              : undefined
          }
          onMenuOpenChange={setMenuState}
        />
        <ThumbnailGalleryItemVisual
          hoverZoom={hoverZoom}
          menuOpen={menuOpen}
          className={visualClassName}
        >
          {children}
        </ThumbnailGalleryItemVisual>
      </ThumbnailGalleryItemFrame>
    </ThumbnailItemActionsProvider>
  );
}
