// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  IconCards,
  IconClockX,
  IconExternalLink,
  IconEyeOff,
  IconHeart,
  IconPhoto,
} from "@tabler/icons-react";

import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import { useOptionalThumbnailItemActions } from "./thumbnail-item-actions-context";
import { useThumbnailItemActions } from "./use-thumbnail-item-actions";

import type {
  ThumbnailItemActionData,
  ThumbnailItemActions,
} from "./use-thumbnail-item-actions";
import type { LinkOptions } from "@tanstack/react-router";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui-primitives/context-menu";

interface ThumbnailGalleryItemContextMenuProps {
  item: ThumbnailItemActionData;
  /** Hide review queue actions (useful when already in review context) */
  hideReviewActions?: boolean;
  anchor?: Element;
  fileLink?: LinkOptions;
}

export function ThumbnailGalleryItemContextMenu(
  props: ThumbnailGalleryItemContextMenuProps,
) {
  return (
    <ContextMenuContent
      anchor={props.anchor}
      className="bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm"
    >
      <ThumbnailGalleryItemContextMenuBody {...props} />
    </ContextMenuContent>
  );
}

function ThumbnailGalleryItemContextMenuBody(
  props: ThumbnailGalleryItemContextMenuProps,
) {
  const actions = useOptionalThumbnailItemActions();
  return actions ? (
    <ThumbnailContextMenuView {...props} actions={actions} />
  ) : (
    <StandaloneThumbnailContextMenu {...props} />
  );
}

function StandaloneThumbnailContextMenu(
  props: ThumbnailGalleryItemContextMenuProps,
) {
  const actions = useThumbnailItemActions(props.item, props.hideReviewActions);
  return <ThumbnailContextMenuView {...props} actions={actions} />;
}

function ThumbnailContextMenuView({
  item,
  hideReviewActions = false,
  fileLink,
  actions,
}: ThumbnailGalleryItemContextMenuProps & { actions: ThumbnailItemActions }) {
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const { actionGroups, commands, queueRemaining, infoMode, reviewSource } =
    actions;
  const menuActionGroups = actionGroups.filter(
    (group) => group.id !== "external",
  );
  const pagesGroupIndex = menuActionGroups.findIndex(
    (group) => group.id === "pages",
  );
  menuActionGroups.splice(
    pagesGroupIndex < 0 ? menuActionGroups.length : pagesGroupIndex,
    0,
    { id: "ratings", actions: [] },
  );
  const openActions = actionGroups
    .filter((group) => group.id === "navigation" || group.id === "external")
    .flatMap((group) => group.actions);

  // Show clear actions based on infoMode
  const showClearViewtime = infoMode === "viewtime";
  const showClearViews = infoMode === "views";
  const newReviewItem = (
    <ContextMenuItem onClick={commands.newReview.onClick}>
      <IconCards />
      New review from here
    </ContextMenuItem>
  );

  return (
    <>
      {/* Review actions */}
      {!hideReviewActions &&
        (queueRemaining > 0 ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger className="gap-3">
              <IconCards />
              Review
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              {newReviewItem}
              <ContextMenuItem onClick={commands.addToReview.onClick}>
                <span aria-hidden className="inline-flex items-center">
                  <IconCards />
                  <span className="-ml-1.5 text-xl font-normal [-webkit-text-stroke:3px_var(--color-muted)]">
                    +
                  </span>
                  <span className="ml-[-1ch] text-xl font-normal">+</span>
                </span>
                Add to review from here
              </ContextMenuItem>
            </ContextMenuSubContent>
          </ContextMenuSub>
        ) : (
          newReviewItem
        ))}

      {/* Clear viewtime/views actions based on infoMode */}
      {(showClearViewtime || showClearViews) && !hideReviewActions && (
        <ContextMenuSeparator />
      )}
      {showClearViewtime && (
        <ContextMenuItem
          onClick={commands.clearViewtime.onClick}
          variant="destructive"
          disabled={commands.clearViewtime.disabled}
          aria-description={commands.clearViewtime.disabledReason}
          title={commands.clearViewtime.disabledReason}
        >
          <IconClockX />
          Clear API viewtime
        </ContextMenuItem>
      )}
      {showClearViews && (
        <ContextMenuItem
          onClick={commands.clearViews.onClick}
          variant="destructive"
          disabled={commands.clearViews.disabled}
          aria-description={commands.clearViews.disabledReason}
          title={commands.clearViews.disabledReason}
        >
          <IconClockX />
          Clear API views
        </ContextMenuItem>
      )}

      {menuActionGroups.length > 0 &&
        (!hideReviewActions || showClearViewtime || showClearViews) && (
          <ContextMenuSeparator />
        )}

      {menuActionGroups.map((group, groupIndex) => {
        const isOpenGroup = group.id === "navigation";
        const actionItems = (isOpenGroup ? openActions : group.actions).map(
          (action) => (
            <ContextMenuItem
              key={action.id}
              onClick={action.disabled ? undefined : action.onClick}
              variant={action.variant}
              disabled={action.disabled}
              aria-description={action.disabledReason}
              title={action.disabledReason}
            >
              <action.icon />
              {action.label}
              {action.external && (
                <IconExternalLink className="ml-auto opacity-50" />
              )}
            </ContextMenuItem>
          ),
        );

        return (
          <div key={group.id}>
            {groupIndex > 0 && <ContextMenuSeparator />}
            {isOpenGroup ? (
              <ContextMenuSub>
                <ContextMenuSubTrigger className="gap-3">
                  <IconPhoto />
                  Open
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                  {fileLink && (
                    <ContextMenuItem
                      render={
                        <Link to={fileLink.to} params={fileLink.params} />
                      }
                    >
                      <IconPhoto />
                      Open file
                    </ContextMenuItem>
                  )}
                  {actionItems}
                </ContextMenuSubContent>
              </ContextMenuSub>
            ) : group.id === "ratings" ? (
              <ContextMenuSub open={ratingsOpen} onOpenChange={setRatingsOpen}>
                <ContextMenuSubTrigger className="gap-3">
                  <IconHeart />
                  Ratings
                </ContextMenuSubTrigger>
                <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 max-h-[min(60dvh,var(--available-height))] min-w-56 backdrop-blur-sm">
                  {ratingsOpen && (
                    <ThumbnailGalleryRatingsMenuContent fileId={item.file_id} />
                  )}
                </ContextMenuSubContent>
              </ContextMenuSub>
            ) : (
              actionItems
            )}
          </div>
        );
      })}

      {reviewSource && (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={commands.hideFromView.onClick}>
            <IconEyeOff />
            Hide from view
          </ContextMenuItem>
        </>
      )}
    </>
  );
}
