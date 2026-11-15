// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  linkOptions,
  useElementScrollRestoration,
} from "@tanstack/react-router";
import { useVirtualizer } from "@tanstack/react-virtual";

import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { SwipeDirection } from "@/stores/review-settings-store";
import type { FileMetadataReader } from "@/integrations/hydrus-api/queries/file-metadata-cache";

import { ThumbnailGalleryItemContent } from "@/components/thumbnail-gallery/thumbnail-gallery-item-content";
import { ThumbnailGalleryItemContextMenu } from "@/components/thumbnail-gallery/thumbnail-gallery-item-context-menu";
import { ThumbnailGalleryRatingsMenu } from "@/components/thumbnail-gallery/thumbnail-gallery-ratings-menu";
import { ThumbnailItemActionsProvider } from "@/components/thumbnail-gallery/thumbnail-item-actions-provider";
import {
  ThumbnailGalleryItemFrame,
  ThumbnailGalleryItemPrimaryAction,
  ThumbnailGalleryItemVisual,
} from "@/components/thumbnail-gallery/thumbnail-gallery-item-frame";
import { resolveThumbnailGalleryCommand } from "@/components/thumbnail-gallery/thumbnail-gallery-interactions";
import { ThumbnailGalleryItemContextRoot } from "@/components/thumbnail-gallery/thumbnail-gallery-context";
import { ScrollArea } from "@/components/ui-primitives/scroll-area";
import { Skeleton } from "@/components/ui-primitives/skeleton";
import { useInfiniteGetFilesMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import {
  getCachedInfiniteFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useThumbnailDimensions } from "@/integrations/hydrus-api/queries/options";
import { shouldIgnoreKeyboardEvent } from "@/lib/keyboard-utils";
import {
  useGalleryEnableHoverZoom,
  useGalleryEntryDuration,
  useGalleryHorizontalGap,
  useGalleryHoverZoomDuration,
  useGalleryImageBackground,
} from "@/stores/gallery-settings-store";
import {
  useThumbnailActionButtons,
  useThumbnailPrimaryAction,
  useThumbnailSecondaryAction,
} from "@/stores/thumbnail-interaction-settings-store";

/** Height of the polaroid-style footer strip in pixels (h-6 = 24px) */
const ITEM_FOOTER_HEIGHT = 24;

/** Min/max aspect ratio clamps to prevent extreme sizes */
const MIN_ASPECT_RATIO = 0.5;
const MAX_ASPECT_RATIO = 3;

/** Maximum height for filmstrip tiles */
const MAX_FILMSTRIP_HEIGHT = 250;

interface ReviewDecisionFilmstripProps {
  /** File IDs to display in this filmstrip */
  fileIds: Array<number>;
  direction: SwipeDirection;
  /** Unique key for scroll restoration (e.g., direction name) */
  scrollKey?: string;
}

/**
 * Horizontally scrolling, virtualized filmstrip of thumbnail tiles.
 * Uses fixed height (from Hydrus thumbnail settings) with variable width based on aspect ratio.
 * Follows the same patterns as ThumbnailGallery for consistency.
 */
export function ReviewDecisionFilmstrip({
  fileIds,
  direction,
  scrollKey,
}: ReviewDecisionFilmstripProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Unique ID for scroll restoration
  const scrollRestorationId = scrollKey ? `filmstrip-${scrollKey}` : undefined;

  // Get scroll restoration entry for horizontal scroll position
  // id is required when using data-scroll-restoration-id attribute
  const scrollEntry = useElementScrollRestoration({
    id: scrollRestorationId ?? "filmstrip",
  });
  const initialOffset = scrollRestorationId ? scrollEntry?.scrollX : undefined;

  // Get thumbnail dimensions from Hydrus service settings, capped at max height
  const dimensions = useThumbnailDimensions();
  const fixedHeight = Math.min(dimensions.height, MAX_FILMSTRIP_HEIGHT);
  const contentHeight = fixedHeight - ITEM_FOOTER_HEIGHT;

  // Gallery settings for consistent styling
  const horizontalGap = useGalleryHorizontalGap();
  const imageBackground = useGalleryImageBackground();
  const entryDuration = useGalleryEntryDuration();
  const hoverZoomDuration = useGalleryHoverZoomDuration();

  // Track which item has an open context menu
  const [openMenuIndex, setOpenMenuIndex] = useState<number | null>(null);

  // Roving tabindex: only one item is tabbable at a time
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const linkRefs = useRef<Map<number, HTMLElement>>(new Map());
  const pendingFocusIndexRef = useRef<number | null>(null);

  const setLinkRef = useCallback(
    (el: HTMLElement | null, itemIndex: number) => {
      if (el) {
        linkRefs.current.set(itemIndex, el);
        if (pendingFocusIndexRef.current === itemIndex) {
          pendingFocusIndexRef.current = null;
          el.focus({ preventScroll: true });
        }
      } else {
        linkRefs.current.delete(itemIndex);
      }
    },
    [],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (shouldIgnoreKeyboardEvent(e.nativeEvent)) return;
    const command = resolveThumbnailGalleryCommand(e);
    const currentVirtualItems = virtualizer.getVirtualItems();
    const currentIndex =
      focusedIndex ??
      (currentVirtualItems.length > 0 ? currentVirtualItems[0].index : 0);
    if (currentIndex < 0 || currentIndex >= fileIds.length) return;

    let nextIndex: number | null = null;

    switch (command) {
      case "focusRight":
        if (currentIndex < fileIds.length - 1) nextIndex = currentIndex + 1;
        break;
      case "focusLeft":
        if (currentIndex > 0) nextIndex = currentIndex - 1;
        break;
      case "focusFirst":
        nextIndex = 0;
        break;
      case "focusLast":
        nextIndex = fileIds.length - 1;
        break;
      default:
        return;
    }

    if (nextIndex !== null && nextIndex !== currentIndex) {
      e.preventDefault();
      setFocusedIndex(nextIndex);

      const nextEl = linkRefs.current.get(nextIndex);
      if (nextEl) {
        nextEl.focus({ preventScroll: true });
        nextEl.scrollIntoView({
          behavior: e.repeat ? "instant" : "smooth",
          block: "nearest",
          inline: "nearest",
        });
      } else {
        pendingFocusIndexRef.current = nextIndex;
        virtualizer.scrollToIndex(nextIndex, {
          align: "auto",
          behavior: e.repeat ? "auto" : "smooth",
        });
      }
    }
  };

  // Fetch metadata for the file IDs (same as ThumbnailGallery)
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteGetFilesMetadata(fileIds, false);
  const readMetadata = useMemo<FileMetadataReader>(() => {
    const key = getInfiniteFileMetadataQueryKey(fileIds);
    return (queryClient, fileId) =>
      getCachedInfiniteFileMetadata(queryClient, fileId, key);
  }, [fileIds]);

  // Flatten pages into items array (same pattern as ThumbnailGallery)
  const items = useMemo(
    () => (data ? data.pages.flatMap((d) => d.metadata) : []),
    [data],
  );

  // Defer items so old strip stays visible while new items load
  const deferredItems = useDeferredValue(items);

  // Build a lookup map from deferred items for O(1) access by fileId
  const itemsMap = useMemo(() => {
    const map = new Map<number, FileMetadata>();
    for (const item of deferredItems) {
      map.set(item.file_id, item);
    }
    return map;
  }, [deferredItems]);

  // Width cache - invalidates when contentHeight or gap changes (same pattern as gallery heightCache)
  const widthCache = useMemo(
    () => new Map<number, number>(),
    [contentHeight, horizontalGap],
  );

  const getItemWidth = (item: FileMetadata): number => {
    const cached = widthCache.get(item.file_id);
    if (cached !== undefined) return cached;

    const aspectRatio = Math.max(
      MIN_ASPECT_RATIO,
      Math.min(MAX_ASPECT_RATIO, item.width / item.height),
    );
    const width = Math.round(contentHeight * aspectRatio);
    widthCache.set(item.file_id, width);
    return width;
  };

  // Default width for items not yet loaded
  const defaultWidth = Math.round(contentHeight * 1);

  const virtualizer = useVirtualizer({
    horizontal: true,
    count: fileIds.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: (index) => {
      const fileId = fileIds[index];
      const item = itemsMap.get(fileId);
      return (item ? getItemWidth(item) : defaultWidth) + horizontalGap;
    },
    overscan: 3,
    initialOffset,
  });

  const virtualItems = virtualizer.getVirtualItems();
  const lastItemIndex = virtualItems.at(-1)?.index;
  const rovingIndex =
    focusedIndex ?? (virtualItems.length > 0 ? virtualItems[0].index : 0);
  const isFocusedItemRendered = virtualItems.some(
    (item) => item.index === rovingIndex,
  );
  const tabbableIndex = isFocusedItemRendered
    ? rovingIndex
    : virtualItems.length > 0
      ? virtualItems[0].index
      : undefined;
  const getTabIndex = (itemIndex: number) =>
    itemIndex === tabbableIndex ? 0 : -1;

  // Guard against duplicate fetch calls (same pattern as ThumbnailGallery)
  const fetchingRef = useRef(false);
  useEffect(() => {
    fetchingRef.current = isFetchingNextPage;
  }, [isFetchingNextPage]);

  // Infinite scroll - fetch next page when near the end
  useEffect(() => {
    const FETCH_THRESHOLD = Math.min(deferredItems.length * 0.5, 32);
    if (lastItemIndex === undefined) return;
    if (fetchingRef.current) return;

    if (
      lastItemIndex >= deferredItems.length - FETCH_THRESHOLD &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchingRef.current = true;
      fetchNextPage();
    }
  }, [
    hasNextPage,
    fetchNextPage,
    deferredItems.length,
    lastItemIndex,
    isFetchingNextPage,
  ]);

  // Re-measure when items or dimensions change
  useEffect(() => {
    virtualizer.measure();
  }, [deferredItems, contentHeight, horizontalGap, virtualizer]);

  // Redirect vertical wheel events to horizontal scroll (pointer devices only)
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Only redirect vertical scroll when there's horizontal overflow
      if (el.scrollWidth <= el.clientWidth) return;
      if (e.deltaY === 0) return;

      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  if (fileIds.length === 0) {
    return null;
  }

  return (
    <ThumbnailGalleryItemContextRoot
      infoMode="filesize"
      readMetadata={readMetadata}
    >
      <div
        className="group/gallery"
        data-image-bg={imageBackground}
        onKeyDown={handleKeyDown}
        style={{
          "--gallery-entry-duration": `${entryDuration}ms`,
          "--gallery-hover-zoom-duration": `${hoverZoomDuration}ms`,
        }}
      >
        <ScrollArea
          viewportClassName="scroll-p-2 p-2 pb-5"
          orientation="horizontal"
          ref={scrollContainerRef}
          tabIndex={-1}
          scrollRestorationId={scrollRestorationId}
        >
          <div
            className="relative mx-auto"
            style={{
              width: `${virtualizer.getTotalSize()}px`,
              height: `${fixedHeight}px`,
            }}
          >
            {virtualItems.map((virtualItem) => {
              const fileId = fileIds[virtualItem.index];
              const item = itemsMap.get(fileId);
              const itemWidth = item ? getItemWidth(item) : defaultWidth;

              return (
                <div
                  key={virtualItem.key}
                  className="absolute top-0 left-0"
                  style={{
                    width: `${itemWidth}px`,
                    height: `${fixedHeight}px`,
                    transform: `translateX(${virtualItem.start}px)`,
                  }}
                >
                  {item ? (
                    <FilmstripItem
                      width={itemWidth}
                      direction={direction}
                      item={item}
                      fileId={fileId}
                      itemIndex={virtualItem.index}
                      tabIndex={getTabIndex(virtualItem.index)}
                      setLinkRef={setLinkRef}
                      onItemFocus={setFocusedIndex}
                      isMenuOpen={openMenuIndex === virtualItem.index}
                      onMenuOpenChange={(open) =>
                        setOpenMenuIndex(open ? virtualItem.index : null)
                      }
                    />
                  ) : (
                    <Skeleton className="h-full w-full rounded-sm" />
                  )}
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </div>
    </ThumbnailGalleryItemContextRoot>
  );
}

// --- Filmstrip Item (with optional context menu) ---

interface FilmstripItemProps {
  width: number;
  direction: SwipeDirection;
  item: FileMetadata;
  fileId: number;
  itemIndex: number;
  tabIndex: number;
  setLinkRef: (el: HTMLElement | null, itemIndex: number) => void;
  onItemFocus: (itemIndex: number) => void;
  isMenuOpen: boolean;
  onMenuOpenChange: (open: boolean) => void;
}

function FilmstripItem({
  width,
  direction,
  item,
  fileId,
  itemIndex,
  tabIndex,
  setLinkRef,
  onItemFocus,
  isMenuOpen,
  onMenuOpenChange,
}: FilmstripItemProps) {
  const secondaryAction = useThumbnailSecondaryAction();
  const primaryAction = useThumbnailPrimaryAction();
  const thumbnailButtons = useThumbnailActionButtons();
  const enableHoverZoom = useGalleryEnableHoverZoom();
  const hasMenu =
    secondaryAction.type === "contextMenu" ||
    primaryAction.type === "contextMenu" ||
    thumbnailButtons.some(({ action }) => action.type === "contextMenu");
  const hasRatingsMenu =
    secondaryAction.type === "ratings" ||
    primaryAction.type === "ratings" ||
    thumbnailButtons.some(({ action }) => action.type === "ratings");
  const fileLink = linkOptions({
    to: "/review/results/$direction/$fileId",
    params: { direction, fileId: String(fileId) },
  });

  return (
    <ThumbnailItemActionsProvider item={item} hideReviewActions>
      <ThumbnailGalleryItemFrame menuOpen={isMenuOpen}>
        <ThumbnailGalleryItemPrimaryAction
          fileLink={fileLink}
          width={width}
          itemIndex={itemIndex}
          tabIndex={tabIndex}
          setFocusTarget={setLinkRef}
          onFocus={onItemFocus}
          aria-label={`File ${fileId}`}
          contextMenu={
            hasMenu
              ? (anchor) => (
                  <ThumbnailGalleryItemContextMenu
                    item={item}
                    hideReviewActions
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
                    fileId={fileId}
                    anchor={anchor}
                  />
                )
              : undefined
          }
          buttons={thumbnailButtons}
          buttonsClassName="bottom-7"
          secondaryAction={secondaryAction}
          onMenuOpenChange={onMenuOpenChange}
        />
        <ThumbnailGalleryItemVisual
          hoverZoom={enableHoverZoom ? "image" : undefined}
          menuOpen={isMenuOpen}
        >
          <ThumbnailGalleryItemContent item={item} imageLoading="eager" />
        </ThumbnailGalleryItemVisual>
      </ThumbnailGalleryItemFrame>
    </ThumbnailItemActionsProvider>
  );
}
