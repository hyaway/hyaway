// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";
import { useFileItemActions } from "@/components/file-actions/file-action-executor";
import { FileRatingsMenuContent } from "@/components/file-actions/file-ratings-menu-content";
import {
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { useGalleryQuickActionsDisplayMode } from "@/stores/gallery-settings-store";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import { FILMSTRIP_DISPLAY_MODE_OVERRIDES } from "./thumbnail-action-layout";
import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import type { FileItemActionData } from "@/components/file-actions/file-action-executor";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { QuickActionButton } from "@/lib/quick-actions";
import type { FileOpenAction } from "@/components/file-actions/file-open-action";
import type { ReactNode } from "react";
import type { GalleryQuickActionsDisplayMode } from "@/stores/gallery-settings-store";

interface ThumbnailGalleryItemInteractionsProps {
  item: FileItemActionData;
  fileLink: FileOpenAction;
  width: number;
  itemIndex: number;
  tabIndex: number;
  setFocusTarget?: (element: HTMLElement | null, itemIndex: number) => void;
  onFocus?: (itemIndex: number) => void;
  "aria-label": string;
  className?: string;
  hideReviewActions?: boolean;
  hoverZoom?: boolean;
  showFooter?: boolean;
  stripContent?: ReactNode;
  children: ReactNode;
  onActiveChange?: (active: boolean) => void;
}

export function ThumbnailGalleryItemInteractions({
  ...props
}: ThumbnailGalleryItemInteractionsProps) {
  const primaryAction = useThumbnailPrimaryAction();
  const secondaryAction = useThumbnailSecondaryAction();
  const buttons = useQuickActionButtons();
  const displayMode = useGalleryQuickActionsDisplayMode();
  return (
    <ThumbnailItemInteractions
      {...props}
      primaryAction={primaryAction}
      secondaryAction={secondaryAction}
      buttons={buttons}
      displayMode={displayMode}
    />
  );
}

export function ThumbnailFilmstripItemInteractions(
  props: ThumbnailGalleryItemInteractionsProps,
) {
  const buttons = useQuickActionButtons();
  const displayMode = useGalleryQuickActionsDisplayMode();
  return (
    <ThumbnailItemInteractions
      {...props}
      hideReviewActions
      primaryAction={{ type: "open" }}
      secondaryAction={{ type: "contextMenu" }}
      buttons={buttons}
      displayMode={FILMSTRIP_DISPLAY_MODE_OVERRIDES[displayMode] ?? displayMode}
    />
  );
}

function ThumbnailItemInteractions({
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
  showFooter = true,
  stripContent,
  children,
  onActiveChange,
  primaryAction,
  secondaryAction,
  buttons,
  displayMode,
}: ThumbnailGalleryItemInteractionsProps & {
  primaryAction: ThumbnailAction;
  secondaryAction: ThumbnailAction;
  buttons: Array<QuickActionButton>;
  displayMode: GalleryQuickActionsDisplayMode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const commands = useFileItemActions(item, hideReviewActions);
  const active = menuOpen || commands.isTagsOpen;
  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);
  const displayedButtons =
    displayMode === "hidden" ||
    (displayMode === "footer-strip-combined" && !showFooter)
      ? []
      : buttons;
  const actions = [
    primaryAction,
    secondaryAction,
    ...buttons.map(({ action }) => action),
  ];
  const hasContextMenu = actions.some(
    (action) =>
      action.type === "contextMenu" ||
      action.type === "quickActions" ||
      action.type === "ratingMenu",
  );
  const setMenuState = (open: boolean) => {
    setMenuOpen(open);
  };

  return (
    <ThumbnailGalleryItemFrame menuOpen={active}>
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
        commands={commands}
        ratingMenu={(action) => (
          <FileRatingsMenuContent
            item={item}
            serviceKey={action.serviceKey ?? ""}
          />
        )}
        buttons={displayedButtons}
        displayMode={displayMode}
        stripContent={stripContent}
        buttonsClassName={
          showFooter && displayMode !== "footer-strip-combined"
            ? displayMode === "button-combined"
              ? "bottom-7"
              : "bottom-6"
            : undefined
        }
        secondaryAction={secondaryAction}
        contextMenu={
          hasContextMenu
            ? (anchor, quickActionsOnly, ratingServiceKey) => (
                <ThumbnailGalleryItemContextMenu
                  item={item}
                  hideReviewActions={hideReviewActions}
                  anchor={anchor}
                  fileLink={fileLink}
                  showOpenFile={primaryAction.type !== "open"}
                  quickActionsOnly={quickActionsOnly}
                  ratingServiceKey={ratingServiceKey}
                />
              )
            : undefined
        }
        onMenuOpenChange={setMenuState}
      />
      <ThumbnailGalleryItemVisual hoverZoom={hoverZoom} menuOpen={active}>
        {children}
      </ThumbnailGalleryItemVisual>
    </ThumbnailGalleryItemFrame>
  );
}
