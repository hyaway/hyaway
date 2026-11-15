// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useEffect, useMemo, useRef, useState } from "react";
import { linkOptions } from "@tanstack/react-router";

import { ThumbnailGalleryItemContent } from "./thumbnail-gallery-item-content";
import { ThumbnailGalleryItemContextMenu } from "./thumbnail-gallery-item-context-menu";
import { ThumbnailGalleryRatingsMenu } from "./thumbnail-gallery-ratings-menu";
import { ThumbnailItemActionsProvider } from "./thumbnail-item-actions-provider";
import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "./thumbnail-gallery-item-frame";
import type { LinkOptions } from "@tanstack/react-router";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import { isStaticImage } from "@/lib/mime-utils";
import { cn } from "@/lib/utils";
import {
  useGalleryEnableHoverZoom,
  useGalleryImageLoadMode,
  useGalleryOptimizeSizeThresholdMB,
  useGalleryRenderQuality,
  useGalleryShowFooter,
} from "@/stores/gallery-settings-store";
import {
  useThumbnailActionButtons,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";

export {
  ThumbnailImage,
  type ThumbnailImageProps,
} from "./thumbnail-gallery-item-image";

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
  totalItemsCount: number;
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
  totalItemsCount,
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
  const [menuOpen, setMenuOpen] = useState(false);
  const secondaryAction = useThumbnailSecondaryAction();
  const primaryAction = useThumbnailPrimaryAction();
  const thumbnailButtons = useThumbnailActionButtons();
  const hasMenu =
    secondaryAction.type === "contextMenu" ||
    primaryAction.type === "contextMenu" ||
    thumbnailButtons.some(({ action }) => action.type === "contextMenu");
  const hasRatingsMenu =
    secondaryAction.type === "ratings" ||
    primaryAction.type === "ratings" ||
    thumbnailButtons.some(({ action }) => action.type === "ratings");
  const enableHoverZoom = useGalleryEnableHoverZoom();
  const imageLoadMode = useGalleryImageLoadMode();
  const renderQuality = useGalleryRenderQuality();
  const optimizeSizeThresholdMB = useGalleryOptimizeSizeThresholdMB();
  const showFooter = useGalleryShowFooter();
  const fileLink = getFileLink(item.file_id);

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

  const isTopRow = virtualRow.index < lanes;
  const lastRowStart = totalItemsCount - 2 * lanes;
  const isBottomRow = virtualRow.index >= lastRowStart;

  const { scale, horizontalOrigin } = useMemo(() => {
    // Base scale from thumbnail size (clamped between 1.05 and 3)
    const sourceWidth =
      imageLoadMode !== "thumbnail" && isStaticImage(item.mime)
        ? item.width
        : item.thumbnail_width;
    const baseScale = Math.min(
      Math.max(
        Math.min(lanes * width, (sourceWidth ?? width) * 1.1) / width,
        1.05,
      ),
      2.5,
    );

    // Calculate max scale for each horizontal origin type
    const spaceLeft = virtualRow.lane;
    const spaceRight = lanes - 1 - virtualRow.lane;

    const maxScaleLeft = spaceRight + 1; // origin-left: expands right
    const maxScaleRight = spaceLeft + 1; // origin-right: expands left
    const maxScaleCenter = 1 + 2 * Math.min(spaceLeft, spaceRight); // origin-center: both ways

    // Pick the origin that allows the largest scale (up to baseScale)
    const options = [
      { origin: "left" as const, maxScale: maxScaleLeft },
      { origin: "right" as const, maxScale: maxScaleRight },
      { origin: "center" as const, maxScale: maxScaleCenter },
    ];

    // Sort by maxScale descending, prefer center if tied
    options.sort((a, b) => {
      if (b.maxScale !== a.maxScale) return b.maxScale - a.maxScale;
      if (a.origin === "center") return -1;
      if (b.origin === "center") return 1;
      return 0;
    });

    const best = options[0];
    return {
      scale: Math.min(baseScale, best.maxScale),
      horizontalOrigin: best.origin,
    };
  }, [
    lanes,
    width,
    item.mime,
    item.width,
    item.thumbnail_width,
    imageLoadMode,
    virtualRow.lane,
  ]);

  const originClass = useMemo(() => {
    if (isTopRow) {
      if (horizontalOrigin === "left") return "origin-top-left";
      if (horizontalOrigin === "right") return "origin-top-right";
      return "origin-top";
    }
    if (isBottomRow) {
      if (horizontalOrigin === "left") return "origin-bottom-left";
      if (horizontalOrigin === "right") return "origin-bottom-right";
      return "origin-bottom";
    }
    if (horizontalOrigin === "left") return "origin-left";
    if (horizontalOrigin === "right") return "origin-right";
    return "origin-center";
  }, [isTopRow, isBottomRow, horizontalOrigin]);

  return (
    <li
      style={{
        width: `${width}px`,
        height: `${height}px`,
        transform: `translate(${(virtualRow.lane * 100) / lanes}cqw, ${virtualRow.start - scrollMargin}px)`,
        containIntrinsicSize: `${width}px ${height}px`,
        [`--thumbnail-hover-scale`]: `${scale}`,
        [`--thumbnail-hover-reverse-scale`]: `${1 / scale}`,
        [`--badge-offset-scaled`]: `calc(0.25rem / ${scale})`,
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
        menuOpen && "z-30 [content-visibility:visible]",
        className,
      )}
      {...props}
    >
      <ThumbnailItemActionsProvider item={item}>
        <ThumbnailGalleryItemFrame menuOpen={menuOpen}>
          <ThumbnailGalleryItemPrimaryAction
            fileLink={fileLink}
            width={width}
            itemIndex={virtualRow.index}
            tabIndex={tabIndex}
            setFocusTarget={setLinkRef}
            onFocus={onItemFocus}
            className="short:scroll-mt-[calc(var(--header-height-short)+0.5rem)] scroll-mt-[calc(var(--header-height)+0.5rem)]"
            aria-label={`File ${item.file_id}, ${item.mime.split("/")[0]}`}
            contextMenu={
              hasMenu
                ? (anchor) => (
                    <ThumbnailGalleryItemContextMenu
                      item={item}
                      anchor={anchor}
                      fileLink={
                        primaryAction.type !== "open" ? fileLink : undefined
                      }
                    />
                  )
                : undefined
            }
            primaryAction={primaryAction}
            ratingsMenu={
              hasRatingsMenu
                ? (anchor) => (
                    <ThumbnailGalleryRatingsMenu
                      fileId={item.file_id}
                      anchor={anchor}
                    />
                  )
                : undefined
            }
            buttons={thumbnailButtons}
            buttonsClassName={showFooter ? "bottom-7" : undefined}
            secondaryAction={secondaryAction}
            onMenuOpenChange={setMenuOpen}
          />
          <ThumbnailGalleryItemVisual
            hoverZoom={enableHoverZoom ? "surface" : undefined}
            menuOpen={menuOpen}
            className={enableHoverZoom ? originClass : undefined}
          >
            <ThumbnailGalleryItemContent
              item={item}
              imageLoadMode={imageLoadMode}
              renderQuality={renderQuality}
              optimizeSizeThresholdMB={optimizeSizeThresholdMB}
              showFooter={showFooter}
            />
          </ThumbnailGalleryItemVisual>
        </ThumbnailGalleryItemFrame>
      </ThumbnailItemActionsProvider>
    </li>
  );
});
