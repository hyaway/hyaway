// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  IconBolt,
  IconCards,
  IconExternalLink,
  IconHeart,
  IconPhoto,
} from "@tabler/icons-react";
import { ThumbnailGalleryRatingsMenuContent } from "./thumbnail-gallery-ratings-menu-content";
import { ThumbnailCommandIcon } from "./thumbnail-rating-action";
import { useThumbnailItemActions } from "./thumbnail-action-executor";
import type {
  ThumbnailCommand,
  ThumbnailItemActionData,
  ThumbnailItemActions,
} from "./thumbnail-action-executor";
import type { QuickAction } from "@/lib/quick-actions";
import type { LinkOptions } from "@tanstack/react-router";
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
  item: ThumbnailItemActionData;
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
        <ThumbnailGalleryRatingsMenuContent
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

function ActionItem({ action }: { action: ThumbnailCommand }) {
  return (
    <ContextMenuItem
      onClick={action.disabled ? undefined : action.onClick}
      variant={action.variant}
      disabled={action.disabled}
      aria-description={action.disabledReason}
      title={action.disabledReason}
    >
      <ThumbnailCommandIcon command={action} />
      {action.label}
      {action.external && <IconExternalLink className="ml-auto opacity-50" />}
    </ContextMenuItem>
  );
}

function QuickActionItem({
  action,
  getCommand,
  fileLink,
  item,
}: {
  action: QuickAction;
  getCommand: ThumbnailItemActions["getCommand"];
  fileLink?: LinkOptions;
  item: ThumbnailItemActionData;
}) {
  if (action.type === "ratingMenu") {
    return (
      <ThumbnailGalleryRatingsMenuContent
        item={item}
        serviceKey={action.serviceKey ?? ""}
      />
    );
  }
  if (action.type === "open") {
    if (!fileLink) return null;
    return (
      <ContextMenuItem
        render={<Link to={fileLink.to} params={fileLink.params} />}
      >
        <IconPhoto />
        Open file
      </ContextMenuItem>
    );
  }
  return <ActionItem action={getCommand(action)} />;
}

function ThumbnailContextMenuBody({
  item,
  hideReviewActions = false,
  fileLink,
  showOpenFile = true,
  quickActionsOnly = false,
}: Omit<ThumbnailGalleryItemContextMenuProps, "anchor">) {
  const [ratingsOpen, setRatingsOpen] = useState(false);
  const { getCommand, queueRemaining, infoMode, reviewSource } =
    useThumbnailItemActions(item, hideReviewActions);
  const buttons = useQuickActionButtons();
  const permanentlyDeleted = item.is_deleted && !item.is_trashed;
  const showClearViewtime = infoMode === "viewtime";
  const showClearViews = infoMode === "views";
  const quickActions = buttons
    .filter(({ action }) => action.type !== "open" || fileLink !== undefined)
    .map(({ id, action }) => (
      <QuickActionItem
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
              <ActionItem action={getCommand("newReview")} />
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
          <ActionItem action={getCommand("newReview")} />
        ))}

      {(showClearViewtime || showClearViews) && !hideReviewActions && (
        <ContextMenuSeparator />
      )}
      {showClearViewtime && <ActionItem action={getCommand("clearViewtime")} />}
      {showClearViews && <ActionItem action={getCommand("clearViews")} />}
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
          <ActionItem action={getCommand("openInNewTab")} />
          {!permanentlyDeleted && (
            <>
              <ActionItem action={getCommand("download")} />
              <ActionItem action={getCommand("openOriginal")} />
              <ActionItem action={getCommand("openThumbnail")} />
            </>
          )}
        </ContextMenuSubContent>
      </ContextMenuSub>

      {!permanentlyDeleted && (
        <>
          <ContextMenuSeparator />
          <ActionItem action={getCommand("trash")} />
          <ActionItem action={getCommand("archive")} />
        </>
      )}

      <ContextMenuSeparator />
      <ContextMenuSub open={ratingsOpen} onOpenChange={setRatingsOpen}>
        <ContextMenuSubTrigger className="gap-3">
          <IconHeart />
          Ratings
        </ContextMenuSubTrigger>
        <ContextMenuSubContent className="bg-popover/95 supports-backdrop-filter:bg-popover/75 max-h-[min(60dvh,var(--available-height))] min-w-56 backdrop-blur-sm">
          {ratingsOpen && <ThumbnailGalleryRatingsMenuContent item={item} />}
        </ContextMenuSubContent>
      </ContextMenuSub>

      {(!permanentlyDeleted || reviewSource) && (
        <>
          <ContextMenuSeparator />
          {!permanentlyDeleted && (
            <ActionItem action={getCommand("scratchpad")} />
          )}
          {reviewSource && <ActionItem action={getCommand("hideFromView")} />}
        </>
      )}
    </>
  );
}
