// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useRouter } from "@tanstack/react-router";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { AnimatePresence, useReducedMotion } from "motion/react";
import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { ScrollPositionBadge } from "@/components/scroll-position-badge";
import { ThumbnailGalleryTagsSidebar } from "@/components/tag/thumbnail-gallery-tags-sidebar";
import { EmptyState } from "@/components/page-shell/empty-state";
import { PageError } from "@/components/page-shell/page-error";
import { Button } from "@/components/ui-primitives/button";
import { Spinner } from "@/components/ui-primitives/spinner";
import { useGalleryFilterActions } from "@/stores/gallery-filter-store";
import {
  useEffectiveGalleryBaseWidthMode,
  useThumbnailDimensions,
} from "@/integrations/hydrus-api/queries/options";
import { useMasonryNavigation } from "@/hooks/use-masonry-navigation";
import { useGalleryResponsiveLanes } from "@/hooks/use-responsive-lanes";
import {
  useElementScrollRestoration,
  useScrollRestoration,
} from "@/hooks/use-scroll-restoration";
import {
  useGalleryCustomBaseWidth,
  useGalleryEntryDuration,
  useGalleryHorizontalGap,
  useGalleryHoverZoomDuration,
  useGalleryImageBackground,
  useGalleryLinkImageBackground,
  useGalleryQuickActionsDisplayMode,
  useGalleryReflowDuration,
  useGalleryShowFooter,
  useGalleryShowScrollBadge,
  useGalleryVerticalGap,
} from "@/stores/gallery-settings-store";
import { useQuickActionButtons } from "@/stores/quick-actions-store";
import { useImageBackground as useFileViewerImageBackground } from "@/stores/file-viewer-settings-store";
import { useSidebarIsTransitioning } from "@/stores/sidebar-store";
import { RightSidebarPortal } from "../app-shell/right-sidebar-portal";
import { getThumbnailActionFooterHeight } from "./thumbnail-action-layout";
import { ThumbnailActionsProvider } from "./thumbnail-actions-provider";
import { ThumbnailGallerySkeleton } from "./thumbnail-gallery-skeleton";
import {
  getThumbnailGalleryFetchReason,
  isThumbnailGalleryNearRenderedEnd,
} from "./thumbnail-gallery-load-more";
import {
  ITEM_FOOTER_HEIGHT,
  ThumbnailGalleryItem,
} from "./thumbnail-gallery-item";
import type { ThumbnailGalleryModel } from "./use-thumbnail-gallery-model";
import type { ThumbnailGalleryView } from "./use-thumbnail-gallery-view";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type {
  FileLinkBuilder,
  ThumbnailGalleryExitAnimation,
} from "./thumbnail-gallery-item";

export interface ThumbnailGalleryProps {
  model: ThumbnailGalleryModel;
  /** Custom link builder for contextual navigation */
  getFileLink?: FileLinkBuilder;
  /**
   * When true, preserve the current window scroll on mount instead of
   * restoring a previously saved one.
   */
  preserveCurrentScroll?: boolean;
  /** Accessible label for the gallery */
  "aria-label"?: string;
}

export function ThumbnailGallery({
  model,
  getFileLink,
  preserveCurrentScroll,
  "aria-label": ariaLabel = "File gallery",
}: ThumbnailGalleryProps) {
  const defaultDimensions = useThumbnailDimensions();
  const { sourceFileIds, hiddenStatuses, view } = model.state;
  const { metadataQuery, shouldLoadAllMetadata, filterViewKey } = model.meta;

  if (sourceFileIds.length === 0) {
    return <p>Page is empty.</p>;
  }

  if (metadataQuery.isPending) {
    return <ThumbnailGallerySkeleton />;
  }

  if (metadataQuery.isError) {
    return (
      <PageError
        error={metadataQuery.error}
        fallbackMessage="An unknown error occurred while fetching gallery"
      />
    );
  }

  if (metadataQuery.data.pages[0].metadata.length === 0) {
    return <p>No images loaded.</p>;
  }

  return (
    <ThumbnailActionsProvider surface="gallery">
      <PureThumbnailGallery
        metadataQuery={metadataQuery}
        galleryView={view}
        hiddenStatuses={hiddenStatuses}
        filterViewKey={filterViewKey}
        loadAll={shouldLoadAllMetadata}
        defaultDimensions={defaultDimensions}
        getFileLink={getFileLink}
        preserveCurrentScroll={preserveCurrentScroll}
        aria-label={ariaLabel}
      />
    </ThumbnailActionsProvider>
  );
}

function PureThumbnailGallery({
  metadataQuery,
  galleryView,
  hiddenStatuses,
  filterViewKey,
  loadAll,
  defaultDimensions,
  getFileLink,
  preserveCurrentScroll,
  "aria-label": ariaLabel,
}: {
  metadataQuery: ThumbnailGalleryModel["meta"]["metadataQuery"];
  galleryView: ThumbnailGalleryView;
  hiddenStatuses: ThumbnailGalleryModel["state"]["hiddenStatuses"];
  filterViewKey?: string;
  loadAll?: boolean;
  defaultDimensions: { width: number; height: number };
  getFileLink?: FileLinkBuilder;
  preserveCurrentScroll?: boolean;
  "aria-label"?: string;
}) {
  const { isFetchingNextPage, fetchNextPage, hasNextPage } = metadataQuery;
  const { showAllStatuses } = useGalleryFilterActions();
  const router = useRouter();
  const preloadedRouteRef = useRef<string | null>(null);
  const {
    totalItems,
    loadedItemsCount,
    visibleItemsCount,
    visibleLoadedItems,
  } = galleryView;

  const firstVisibleItem = visibleLoadedItems.at(0);
  useEffect(() => {
    if (!firstVisibleItem) return;
    const link = getFileLink
      ? getFileLink(firstVisibleItem.file_id)
      : {
          to: "/file/$fileId" as const,
          params: { fileId: String(firstVisibleItem.file_id) },
        };
    const targetTo = link.to ?? null;
    if (!targetTo || preloadedRouteRef.current === targetTo) return;
    const id = window.requestIdleCallback(() => {
      preloadedRouteRef.current = targetTo;
      void router.preloadRoute({ to: link.to, params: link.params });
    });
    return () => window.cancelIdleCallback(id);
  }, [firstVisibleItem, getFileLink, router]);
  // Deferring the item list is a render concern; action/navigation IDs stay current in galleryView.
  const renderedItems = useDeferredValue(visibleLoadedItems);

  // Get layout settings - defer expensive ones for responsive slider UX
  const baseWidthMode = useEffectiveGalleryBaseWidthMode();
  const customBaseWidth = useGalleryCustomBaseWidth();
  const verticalGap = useGalleryVerticalGap();
  const horizontalGap = useGalleryHorizontalGap();
  const showFooter = useGalleryShowFooter();

  // Animation durations - set as CSS variables at root to avoid child re-renders
  const reflowDuration = useGalleryReflowDuration();
  const entryDuration = useGalleryEntryDuration();
  const hoverZoomDuration = useGalleryHoverZoomDuration();
  const reducedMotion = useReducedMotion();
  const exitAnimation: ThumbnailGalleryExitAnimation = {
    hiddenFileIdSet: galleryView.effectiveHiddenFileIdSet,
    durationMs: reducedMotion ? 0 : Math.min(reflowDuration, 120),
  };

  // Image background setting - use file viewer's when linked
  const galleryImageBackground = useGalleryImageBackground();
  const linkImageBackground = useGalleryLinkImageBackground();
  const fileViewerImageBackground = useFileViewerImageBackground();
  const imageBackground = linkImageBackground
    ? fileViewerImageBackground
    : galleryImageBackground;

  // Determine base width based on mode
  const baseWidth =
    baseWidthMode === "custom" ? customBaseWidth : defaultDimensions.width;

  // Defer layout-affecting values so sliders stay responsive
  const deferredBaseWidth = useDeferredValue(baseWidth);
  const deferredVerticalGap = useDeferredValue(verticalGap);
  const deferredHorizontalGap = useDeferredValue(horizontalGap);

  const parentRef = React.useRef<HTMLDivElement>(null);
  const { width, lanes, laneStride } = useGalleryResponsiveLanes(
    parentRef,
    deferredBaseWidth,
    renderedItems.length,
    { horizontalGap: deferredHorizontalGap },
  );
  const quickActionButtons = useQuickActionButtons();
  const quickActionsDisplayMode = useGalleryQuickActionsDisplayMode();
  const reservedActionFooterHeight = getThumbnailActionFooterHeight(
    quickActionButtons,
    width,
    quickActionsDisplayMode,
    showFooter,
  );
  const hasInteractiveStrip =
    quickActionsDisplayMode === "footer-strip-combined" &&
    reservedActionFooterHeight > 0;
  const footerHeight =
    showFooter && !hasInteractiveStrip ? ITEM_FOOTER_HEIGHT : 0;

  // Use lanes: 1 for virtualizer when measuring to avoid hook order issues
  const effectiveLanes = lanes || 1;
  const isMeasuring = lanes === 0;

  // Cache heights - invalidates when lanes or width changes
  // Both affect height calculation: lanes determines column count, width is used in aspect ratio calc
  const heightCache = useMemo(
    () => new Map<number, number>(),
    [effectiveLanes, width, footerHeight, reservedActionFooterHeight],
  );

  const getItemHeight = (item: FileMetadata) => {
    const cached = heightCache.get(item.file_id);
    if (cached !== undefined) return cached;
    const aspectRatio = Math.max(Math.min(item.height / item.width, 2), 0.33);
    const height =
      Math.max(aspectRatio * width, 64) +
      footerHeight +
      reservedActionFooterHeight;
    heightCache.set(item.file_id, height);
    return height;
  };

  // Get scroll restoration data before creating virtualizer
  const scrollEntry = useElementScrollRestoration({
    getElement: () => window,
  });
  const restoredScrollY = preserveCurrentScroll
    ? undefined
    : scrollEntry?.scrollY;
  const virtualizerInitialOffset = preserveCurrentScroll
    ? () => (typeof document !== "undefined" ? window.scrollY : 0)
    : restoredScrollY;
  const getItemKey = useCallback(
    (index: number) => renderedItems[index].file_id,
    [renderedItems],
  );

  const rowVirtualizer = useWindowVirtualizer({
    count: renderedItems.length,
    getItemKey,
    estimateSize: (i) => {
      const item = renderedItems[i];
      return getItemHeight(item);
    },
    // Lower overscan to reduce concurrent thumbnail loads during fast scroll.
    // 2 rows of buffer is enough for smooth UX without flooding the network.
    overscan: 2,
    gap: deferredVerticalGap,
    lanes: effectiveLanes,
    scrollMargin: parentRef.current?.offsetTop ?? 0,
    initialOffset: virtualizerInitialOffset,
  });

  const totalSize = rowVirtualizer.getTotalSize();

  // Handle scroll restoration - scrolls window when totalSize is ready
  useScrollRestoration(totalSize, restoredScrollY);

  // Cache virtual items to avoid calling getVirtualItems() multiple times
  const virtualItems = rowVirtualizer.getVirtualItems();
  const lastItemIndex = virtualItems.at(-1)?.index;

  // Guard against duplicate fetch calls before isFetchingNextPage updates
  const fetchingRef = useRef(false);
  // Normal infinite scroll is edge-triggered: once it fires near the rendered
  // end, the range must leave that zone before it can fire again.
  const nearEndFetchTriggeredRef = useRef(false);
  useEffect(() => {
    const isNearRenderedEnd = isThumbnailGalleryNearRenderedEnd({
      renderedItemsCount: renderedItems.length,
      lastItemIndex,
      lanes: effectiveLanes,
    });

    if (!isNearRenderedEnd) {
      nearEndFetchTriggeredRef.current = false;
    }

    const fetchReason = getThumbnailGalleryFetchReason({
      hasNextPage,
      isFetchingNextPage,
      isFetchInFlight: fetchingRef.current,
      loadAll,
      totalItems,
      loadedItemsCount,
      visibleItemsCount,
      renderedItemsCount: renderedItems.length,
      lastItemIndex,
      lanes: effectiveLanes,
      hasTriggeredNearEndFetch: nearEndFetchTriggeredRef.current,
    });

    if (!fetchReason) {
      return;
    }

    if (fetchReason === "nearRenderedEnd") {
      nearEndFetchTriggeredRef.current = true;
    }

    // Set synchronously so rerenders before TanStack flips isFetchingNextPage
    // cannot issue the same next-page request twice.
    fetchingRef.current = true;
    void fetchNextPage().finally(() => {
      fetchingRef.current = false;
    });
  }, [
    renderedItems.length,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    lastItemIndex,
    effectiveLanes,
    loadAll,
    loadedItemsCount,
    totalItems,
    visibleItemsCount,
  ]);

  // Re-measure when items or dimensions change
  useEffect(() => {
    rowVirtualizer.measure();
  }, [
    renderedItems,
    width,
    lanes,
    deferredVerticalGap,
    footerHeight,
    reservedActionFooterHeight,
    rowVirtualizer,
  ]);

  const showScrollBadge = useGalleryShowScrollBadge();

  const {
    setGridRef,
    setLinkRef,
    handleKeyDown,
    handleItemFocus,
    getTabIndex,
  } = useMasonryNavigation({
    lanes: effectiveLanes,
    totalItems: renderedItems.length,
    virtualItems,
    scrollToIndex: rowVirtualizer.scrollToIndex,
  });

  // Lock width during sidebar transitions to prevent resize jitter
  const isTransitioning = useSidebarIsTransitioning();
  const lockedWidthRef = useRef<number | null>(null);

  // Capture width when transition starts, clear when it ends
  if (isTransitioning && lockedWidthRef.current === null && parentRef.current) {
    lockedWidthRef.current = parentRef.current.clientWidth;
  } else if (!isTransitioning) {
    lockedWidthRef.current = null;
  }

  const containerStyle = lockedWidthRef.current
    ? { width: `${lockedWidthRef.current}px` }
    : undefined;

  // CSS custom properties for animation durations - avoids re-renders of all items
  const galleryStyle = useMemo(
    () => ({
      ...containerStyle,
      "--gallery-reflow-duration": `${reflowDuration}ms`,
      "--gallery-entry-duration": `${entryDuration}ms`,
      "--gallery-hover-zoom-duration": `${hoverZoomDuration}ms`,
    }),
    [containerStyle, reflowDuration, entryDuration, hoverZoomDuration],
  ) as React.CSSProperties;

  const allFilteredOut =
    renderedItems.length === 0 &&
    !isFetchingNextPage &&
    !hasNextPage &&
    hiddenStatuses.length > 0;

  return (
    <div
      className="group/gallery w-full"
      ref={parentRef}
      style={galleryStyle}
      data-image-bg={imageBackground}
    >
      {isMeasuring ? (
        <ThumbnailGallerySkeleton />
      ) : allFilteredOut ? (
        <EmptyState
          message="No files match the current filter."
          action={
            filterViewKey ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => showAllStatuses(filterViewKey)}
              >
                Show all
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul
            ref={setGridRef}
            role="grid"
            tabIndex={-1}
            aria-label={ariaLabel}
            onKeyDown={handleKeyDown}
            data-scrolling={rowVirtualizer.isScrolling}
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: `calc(100% + ${deferredHorizontalGap}px)`,
            }}
            className="@container relative outline-none"
          >
            <AnimatePresence initial={false} custom={exitAnimation}>
              {virtualItems.map((virtualRow) => {
                const item = renderedItems[virtualRow.index];
                const itemHeight = getItemHeight(item);

                return (
                  <ThumbnailGalleryItem
                    key={virtualRow.key}
                    virtualRow={virtualRow}
                    laneStride={laneStride}
                    item={item}
                    width={width}
                    height={itemHeight}
                    scrollMargin={rowVirtualizer.options.scrollMargin}
                    tabIndex={getTabIndex(virtualRow.index)}
                    setLinkRef={setLinkRef}
                    onItemFocus={handleItemFocus}
                    getFileLink={getFileLink}
                  />
                );
              })}
            </AnimatePresence>
          </ul>
          <ScrollPositionBadge
            current={lastItemIndex === undefined ? 0 : lastItemIndex + 1}
            loaded={renderedItems.length}
            total={totalItems}
            isScrolling={rowVirtualizer.isScrolling}
            show={showScrollBadge}
          />
          {isFetchingNextPage && (
            <div className="flex justify-center py-4">
              <Spinner className="text-muted-foreground size-5" />
            </div>
          )}
          <RightSidebarPortal>
            <ThumbnailGalleryTagsSidebar items={renderedItems} />
          </RightSidebarPortal>
        </>
      )}
    </div>
  );
}
