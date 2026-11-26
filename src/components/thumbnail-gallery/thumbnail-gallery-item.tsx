// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { memo, useState } from "react";
import { motion, useIsPresent } from "motion/react";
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
import { preloadFileMediaViewer } from "@/components/file-detail/viewers/preload-media-viewer";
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

export interface ThumbnailGalleryExitAnimation {
  hiddenFileIds: ReadonlyArray<number>;
  durationMs: number;
}

export interface ThumbnailGalleryItemProps extends React.HTMLAttributes<HTMLLIElement> {
  virtualRow: { lane: number; index: number; start: number };
  laneStride: number;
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
  laneStride,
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
  const isPresent = useIsPresent();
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

  return (
    <li
      style={{
        width: `${width}px`,
        height: `round(nearest, ${height}px, ${pixelStep})`,
        transform: `translate(round(nearest, ${virtualRow.lane * laneStride}px, ${pixelStep}), calc(round(nearest, ${virtualRow.start}px, ${pixelStep}) - ${scrollMargin}px))`,
        containIntrinsicSize: `${width}px ${height}px`,
      }}
      className={cn(
        "absolute top-0 left-0 z-0 flex h-full w-full justify-center overflow-visible [content-visibility:auto]",
        "hover:z-30 hover:[content-visibility:visible]",
        "active:z-30 active:[content-visibility:visible]",
        "has-focus-visible:z-20 has-focus-visible:[content-visibility:visible]",
        "has-[[data-keyboard-focus-visible]:focus-within]:z-20 has-[[data-keyboard-focus-visible]:focus-within]:[content-visibility:visible]",
        width < height ? "flex-col" : "flex-row",
        "ease-[cubic-bezier(0.22,1,0.36,1)] in-data-[scrolling=true]:transition-none motion-safe:transition-transform motion-safe:duration-(--gallery-reflow-duration)",
        active && "z-30 [content-visibility:visible]",
        className,
      )}
      {...props}
      onMouseEnter={(event) => {
        props.onMouseEnter?.(event);
        preloadFileMediaViewer(item.mime);
      }}
      onFocus={(event) => {
        props.onFocus?.(event);
        preloadFileMediaViewer(item.mime);
      }}
      inert={!isPresent}
      aria-hidden={!isPresent || undefined}
    >
      <motion.div
        className="size-full"
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0 }}
        exit="hidden"
        variants={{
          hidden: ({
            hiddenFileIds,
            durationMs,
          }: ThumbnailGalleryExitAnimation) => ({
            opacity: 0,
            transition: {
              duration: hiddenFileIds.includes(item.file_id)
                ? durationMs / 1000
                : 0,
              ease: "easeIn",
            },
          }),
        }}
      >
        <ThumbnailGalleryItemInteractions
          item={item}
          fileLink={fileLink}
          width={width}
          itemIndex={virtualRow.index}
          tabIndex={isPresent ? tabIndex : -1}
          setFocusTarget={isPresent ? setLinkRef : undefined}
          onFocus={isPresent ? onItemFocus : undefined}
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
            reservedActionFooterHeight={getThumbnailActionFooterHeight(
              quickActionButtons,
              width,
              quickActionsDisplayMode,
              showFooter,
            )}
          />
        </ThumbnailGalleryItemInteractions>
      </motion.div>
    </li>
  );
});
