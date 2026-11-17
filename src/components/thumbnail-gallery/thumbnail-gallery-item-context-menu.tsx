// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { IconBolt, IconCards, IconHeart, IconPhoto } from "@tabler/icons-react";
import { useThumbnailGalleryItemContext } from "./thumbnail-gallery-context";
import type { FileItemActionData } from "@/components/file-actions/file-action-executor";
import type { LinkOptions } from "@tanstack/react-router";
import { FileRatingsMenuContent } from "@/components/file-actions/file-ratings-menu-content";
import { useFileItemActions } from "@/components/file-actions/file-action-executor";
import {
  FileCommandMenuItem,
  FileQuickActionItem,
} from "@/components/file-actions/file-quick-action-item";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { cn } from "@/lib/utils";
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui-primitives/context-menu";

interface ThumbnailGalleryItemContextMenuProps {
  item: FileItemActionData;
  hideReviewActions?: boolean;
  anchor?: Element;
  fileLink?: LinkOptions;
  showOpenFile?: boolean;
  quickActionsOnly?: boolean;
  ratingServiceKey?: string;
}

export function ThumbnailGalleryItemContextMenu({
  item,
  hideReviewActions = false,
  anchor,
  fileLink,
  showOpenFile,
  quickActionsOnly,
  ratingServiceKey,
}: ThumbnailGalleryItemContextMenuProps) {
  return (
    <ContextMenuContent
      anchor={anchor}
      side="top"
      align="end"
      alignOffset={0}
      sideOffset={4}
      className={cn(
        "bg-popover/95 supports-backdrop-filter:bg-popover/75 backdrop-blur-sm",
        ratingServiceKey !== undefined && "w-max min-w-0",
      )}
      onKeyDown={(event) => {
        if (
          event.key === "ArrowLeft" &&
          ratingServiceKey === undefined &&
          event.target instanceof Node &&
          event.currentTarget.contains(event.target)
        ) {
          event.preventDefault();
          event.preventBaseUIHandler();
        }
      }}
    >
      {ratingServiceKey !== undefined ? (
        <FileRatingsMenuContent
          item={item}
          serviceKey={ratingServiceKey}
          direct
        />
      ) : (
        <ThumbnailContextMenuBody
          item={item}
          hideReviewActions={hideReviewActions}
          fileLink={fileLink}
          showOpenFile={showOpenFile}
          quickActionsOnly={quickActionsOnly}
        />
      )}
    </ContextMenuContent>
  );
}

function ThumbnailContextMenuBody({
  item,
  hideReviewActions = false,
  fileLink,
  showOpenFile = true,
  quickActionsOnly = false,
}: Omit<ThumbnailGalleryItemContextMenuProps, "anchor">) {
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const { getCommand, queueRemaining, reviewSource } = useFileItemActions(
    item,
    hideReviewActions,
  );
  const { infoMode } = useThumbnailGalleryItemContext();
  const buttons = useQuickActionButtons();
  const permanentlyDeleted = item.is_deleted && !item.is_trashed;
  const showClearViewtime = infoMode === "viewtime";
  const showClearViews = infoMode === "views";
  const quickActions = buttons
    .filter(({ action }) => action.type !== "open" || fileLink !== undefined)
    .map(({ id, action }) => (
      <FileQuickActionItem
        key={id}
        action={action}
        getCommand={getCommand}
        fileLink={fileLink}
        item={item}
      />
    ));

  if (quickActionsOnly) {
    return quickActions.length > 0 ? (
      quickActions
    ) : (
      <ContextMenuItem disabled>No quick actions configured</ContextMenuItem>
    );
  }

  return (
    <>
      {quickActions.length > 2 ? (
        <ContextMenuSub>
          <ContextMenuSubTrigger className="gap-3">
            <IconBolt />
            Quick actions
          </ContextMenuSubTrigger>
          <ContextMenuSubContent>{quickActions}</ContextMenuSubContent>
        </ContextMenuSub>
      ) : (
        quickActions
      )}
      {quickActions.length > 0 && <ContextMenuSeparator />}

      {!hideReviewActions &&
        (queueRemaining > 0 ? (
          <ContextMenuSub>
            <ContextMenuSubTrigger className="gap-3">
              <IconCards />
              Review
            </ContextMenuSubTrigger>
            <ContextMenuSubContent>
              <FileCommandMenuItem action={getCommand("newReview")} />
              <ContextMenuItem onClick={getCommand("addToReview").onClick}>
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
          <FileCommandMenuItem action={getCommand("newReview")} />
        ))}

      {(showClearViewtime || showClearViews) && !hideReviewActions && (
        <ContextMenuSeparator />
      )}
      {showClearViewtime && (
        <FileCommandMenuItem action={getCommand("clearViewtime")} />
      )}
      {showClearViews && (
        <FileCommandMenuItem action={getCommand("clearViews")} />
      )}
      {(!hideReviewActions || showClearViewtime || showClearViews) && (
        <ContextMenuSeparator />
      )}

      <ContextMenuSub>
        <ContextMenuSubTrigger className="gap-3">
          <IconPhoto />
          Open
        </ContextMenuSubTrigger>
        <ContextMenuSubContent>
          {fileLink && showOpenFile && (
            <ContextMenuItem
              render={<Link to={fileLink.to} params={fileLink.params} />}
            >
              <IconPhoto />
              Open file
            </ContextMenuItem>
          )}
          <FileCommandMenuItem action={getCommand("openInNewTab")} />
          {!permanentlyDeleted && (
            <>
              <FileCommandMenuItem action={getCommand("download")} />
              <FileCommandMenuItem action={getCommand("openOriginal")} />
              <FileCommandMenuItem action={getCommand("openThumbnail")} />
            </>
          )}
        </ContextMenuSubContent>
      </ContextMenuSub>

      {!permanentlyDeleted && (
        <>
          <ContextMenuSeparator />
          <FileCommandMenuItem action={getCommand("trash")} />
          <FileCommandMenuItem action={getCommand("archive")} />
        </>
      )}

      <ContextMenuSeparator />
      <ContextMenuSub open={ratingsOpen} onOpenChange={setRatingsOpen}>
        <ContextMenuSubTrigger className="gap-3">
          <IconHeart />
          Ratings
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 max-h-[min(60dvh,var(--available-height))] min-w-56 backdrop-blur-sm">
          {ratingsOpen && <FileRatingsMenuContent item={item} />}
        </ContextMenuSubContent>
      </ContextMenuSub>

      {(!permanentlyDeleted || reviewSource) && (
        <>
          <ContextMenuSeparator />
          {!permanentlyDeleted && (
            <FileCommandMenuItem action={getCommand("scratchpad")} />
          )}
          {reviewSource && (
            <FileCommandMenuItem action={getCommand("hideFromView")} />
          )}
        </>
      )}
    </>
  );
}
