// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useEffect, useRef, useState } from "react";
import { linkOptions } from "@tanstack/react-router";
import { useFileOpenActionBuilder } from "@/components/file-actions/file-open-action";
import { cn } from "@/lib/utils";
import {
  useGalleryEnableHoverZoom,
  useGalleryImageLoadMode,
  useGalleryOptimizeSizeThresholdMB,
  useGalleryQuickActionsDisplayMode,
  useGalleryRenderQuality,
  useGalleryShowFooter,
} from "@/stores/gallery-settings-store";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { ThumbnailGalleryItemContent } from "./thumbnail-gallery-item-content";
import { ThumbnailGalleryItemFooter } from "./thumbnail-gallery-item-footer";
import { ThumbnailGalleryItemInteractions } from "./thumbnail-gallery-item-interactions";
import { getThumbnailActionFooterHeight } from "./thumbnail-action-layout";
import type { LinkOptions } from "@tanstack/react-router";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

/** Height of the polaroid-style footer strip in pixels (h-6 = 24px) */
export const ITEM_FOOTER_HEIGHT = 24;

/**
 * Function to build a link for a file in the current context.
 * Returns type-safe link options for TanStack Router Link.
 */
export type FileLinkBuilder = (fileId: number) => LinkOptions;

/** Default link builder - goes to /file/$fileId */
export const defaultFileLinkBuilder: FileLinkBuilder = (fileId) =>
  linkOptions({
    to: "/file/$fileId",
    params: { fileId: String(fileId) },
  });

// --- Main Item Component ---

export interface ThumbnailGalleryItemProps extends React.HTMLAttributes<HTMLLIElement> {
  virtualRow: { lane: number; index: number; start: number };
  lanes: number;
  item: FileMetadata;
  width: number;
  height: number;
  scrollMargin: number;
  tabIndex?: number;
  /** Stable callback to register focus targets by virtual index */
  setLinkRef?: (el: HTMLElement | null, itemIndex: number) => void;
  /** Stable callback for focus events - receives the current item index */
  onItemFocus?: (itemIndex: number) => void;
  /** Custom link builder for contextual navigation */
  getFileLink?: FileLinkBuilder;
  /** Accessible label for the item link */
  "aria-label"?: string;
}

export const ThumbnailGalleryItem = memo(function ThumbnailGalleryItemMemo({
  virtualRow,
  lanes,
  className,
  item,
  width,
  height,
  scrollMargin,
  tabIndex = 0,
  setLinkRef,
  onItemFocus,
  getFileLink = defaultFileLinkBuilder,
  ...props
}: ThumbnailGalleryItemProps) {
  const buildFileLink = useFileOpenActionBuilder(getFileLink);
  const [active, setActive] = useState(false);
  const enableHoverZoom = useGalleryEnableHoverZoom();
  const imageLoadMode = useGalleryImageLoadMode();
  const renderQuality = useGalleryRenderQuality();
  const optimizeSizeThresholdMB = useGalleryOptimizeSizeThresholdMB();
  const showFooter = useGalleryShowFooter();
  const quickActionButtons = useQuickActionButtons();
  const quickActionsDisplayMode = useGalleryQuickActionsDisplayMode();
  const hasInteractiveStrip =
    showFooter &&
    quickActionsDisplayMode === "footer-strip-combined" &&
    quickActionButtons.length > 0;
  const fileLink = buildFileLink(item);
  const pixelRatio =
    Number.isFinite(window.devicePixelRatio) && window.devicePixelRatio > 0
      ? window.devicePixelRatio
      : 1;
  const pixelStep = `${1 / pixelRatio}px`;

  // Track lane changes to scale animation duration by distance
  const prevLaneRef = useRef(virtualRow.lane);
  const [laneDistance, setLaneDistance] = useState(0);

  useEffect(() => {
    if (prevLaneRef.current !== virtualRow.lane) {
      setLaneDistance(Math.abs(virtualRow.lane - prevLaneRef.current));
      prevLaneRef.current = virtualRow.lane;
    } else {
      prevLaneRef.current = virtualRow.lane;
    }
  }, [virtualRow.lane]);

  // Scale multiplier: sqrt for diminishing returns - 4 lanes = 2x duration, not 4x
  const durationMultiplier = laneDistance > 0 ? Math.sqrt(laneDistance) : 1;

  return (
    <li
      style={{
        width: `${width}px`,
        height: `round(nearest, ${height}px, ${pixelStep})`,
        transform: `translate(round(nearest, ${(virtualRow.lane * 100) / lanes}cqw, ${pixelStep}), calc(round(nearest, ${virtualRow.start}px, ${pixelStep}) - ${scrollMargin}px))`,
        containIntrinsicSize: `${width}px ${height}px`,
        [`--reflow-duration-multiplier`]: durationMultiplier,
      }}
      className={cn(
        "absolute top-0 left-0 z-0 flex h-full w-full justify-center overflow-visible [content-visibility:auto]",
        "hover:z-30 hover:[content-visibility:visible]",
        "active:z-30 active:[content-visibility:visible]",
        "has-focus-visible:z-20 has-focus-visible:[content-visibility:visible]",
        "has-[[data-keyboard-focus-visible]:focus-within]:z-20 has-[[data-keyboard-focus-visible]:focus-within]:[content-visibility:visible]",
        width < height ? "flex-col" : "flex-row",
        "transition-transform duration-[calc(var(--gallery-reflow-duration)*var(--reflow-duration-multiplier))] ease-[cubic-bezier(0.5,0,0.265,1.2)] in-data-[scrolling=true]:transition-none",
        active && "z-30 [content-visibility:visible]",
        className,
      )}
      {...props}
    >
      <ThumbnailGalleryItemInteractions
        item={item}
        fileLink={fileLink}
        width={width}
        itemIndex={virtualRow.index}
        tabIndex={tabIndex}
        setFocusTarget={setLinkRef}
        onFocus={onItemFocus}
        className="short:scroll-mt-[calc(var(--header-height-short)+0.5rem)] scroll-mt-[calc(var(--header-height)+0.5rem)]"
        aria-label={`File ${item.file_id}, ${item.mime.split("/")[0]}`}
        hoverZoom={enableHoverZoom}
        showFooter={showFooter}
        stripContent={
          hasInteractiveStrip ? (
            <ThumbnailGalleryItemFooter
              item={item}
              className="w-full min-w-0 shrink bg-transparent text-inherit"
            />
          ) : undefined
        }
        onActiveChange={setActive}
      >
        <ThumbnailGalleryItemContent
          item={item}
          imageLoadMode={imageLoadMode}
          renderQuality={renderQuality}
          optimizeSizeThresholdMB={optimizeSizeThresholdMB}
          showFooter={showFooter && !hasInteractiveStrip}
          actionsFooterHeight={
            getThumbnailActionFooterHeight(
              quickActionButtons,
              width,
              quickActionsDisplayMode,
            ) + (hasInteractiveStrip ? ITEM_FOOTER_HEIGHT : 0)
          }
        />
      </ThumbnailGalleryItemInteractions>
    </li>
  );
});
