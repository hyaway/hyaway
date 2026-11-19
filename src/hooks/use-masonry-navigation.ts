// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useRef, useState } from "react";
import { resolveThumbnailGalleryCommand } from "@/components/thumbnail-gallery/thumbnail-gallery-interactions";
import { shouldIgnoreKeyboardEvent } from "@/lib/keyboard-utils";
import type { ThumbnailGalleryCommand } from "@/components/thumbnail-gallery/thumbnail-gallery-interactions";

export interface MasonryVirtualItem {
  index: number;
  lane: number;
  start: number;
  size: number;
}

interface ScrollToIndexOptions {
  align?: "start" | "center" | "end" | "auto";
  behavior?: "auto" | "smooth";
}

interface UseMasonryNavigationOptions {
  lanes: number;
  totalItems: number;
  virtualItems: ReadonlyArray<MasonryVirtualItem>;
  scrollToIndex?: (index: number, options?: ScrollToIndexOptions) => void;
}

type MasonryNavigationCommand = Extract<
  ThumbnailGalleryCommand,
  | "focusLeft"
  | "focusRight"
  | "focusUp"
  | "focusDown"
  | "focusFirst"
  | "focusLast"
>;

interface GetMasonryNavigationTargetIndexOptions {
  command: MasonryNavigationCommand;
  currentItem: MasonryVirtualItem;
  virtualItems: ReadonlyArray<MasonryVirtualItem>;
  lanes: number;
  totalItems: number;
  horizontalAnchorPosition?: number;
}

const HORIZONTAL_ANCHOR_MAX_INSET = 12;
const HORIZONTAL_ANCHOR_INSET_RATIO = 0.25;
const KEYBOARD_FOCUS_OPTIONS: FocusOptions = {
  preventScroll: true,
};
const KEYBOARD_FOCUS_ATTRIBUTE = "data-keyboard-focus-visible";

function meaningfullyIntersectsHorizontalAnchor(
  position: number,
  item: MasonryVirtualItem,
): boolean {
  if (item.size <= 0) return false;

  const inset = Math.min(
    HORIZONTAL_ANCHOR_MAX_INSET,
    item.size * HORIZONTAL_ANCHOR_INSET_RATIO,
  );
  return (
    position >= item.start + inset && position <= item.start + item.size - inset
  );
}

function getDistanceToVerticalCenter(
  position: number,
  item: MasonryVirtualItem,
): number {
  return Math.abs(item.start + item.size / 2 - position);
}

export function getMasonryNavigationTargetIndex({
  command,
  currentItem,
  virtualItems,
  lanes,
  totalItems,
  horizontalAnchorPosition,
}: GetMasonryNavigationTargetIndexOptions): number | null {
  if (command === "focusFirst") return 0;
  if (command === "focusLast") return totalItems - 1;

  if (command === "focusLeft" || command === "focusRight") {
    const laneOffset = command === "focusRight" ? 1 : -1;
    const targetLane = (currentItem.lane + laneOffset + lanes) % lanes;
    const candidates = virtualItems.filter((item) => item.lane === targetLane);
    if (candidates.length === 0) return null;
    const anchorPosition =
      horizontalAnchorPosition ?? currentItem.start + currentItem.size / 2;

    return candidates.reduce((closest, candidate) => {
      const candidateIntersects = meaningfullyIntersectsHorizontalAnchor(
        anchorPosition,
        candidate,
      );
      const closestIntersects = meaningfullyIntersectsHorizontalAnchor(
        anchorPosition,
        closest,
      );

      if (candidateIntersects !== closestIntersects) {
        return candidateIntersects ? candidate : closest;
      }

      return getDistanceToVerticalCenter(anchorPosition, candidate) <
        getDistanceToVerticalCenter(anchorPosition, closest)
        ? candidate
        : closest;
    }).index;
  }

  const movingDown = command === "focusDown";
  const candidates = virtualItems.filter(
    (item) =>
      item.lane === currentItem.lane &&
      (movingDown
        ? item.start > currentItem.start
        : item.start < currentItem.start),
  );
  if (candidates.length === 0) return null;

  return candidates.reduce((closest, candidate) =>
    movingDown
      ? candidate.start < closest.start
        ? candidate
        : closest
      : candidate.start > closest.start
        ? candidate
        : closest,
  ).index;
}

/**
 * Hook for masonry-aware arrow key navigation in a virtualized grid.
 *
 * - Arrow Up/Down: Stay in the same lane, move to previous/next item vertically
 * - Arrow Left/Right: Follow a stable horizontal line through central item regions
 * - Home/End: Jump to first/last item
 */
export function useMasonryNavigation({
  lanes,
  totalItems,
  virtualItems,
  scrollToIndex,
}: UseMasonryNavigationOptions) {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const focusedIndexRef = useRef<number | null>(null);
  const virtualItemsRef = useRef(virtualItems);
  virtualItemsRef.current = virtualItems;

  // The grid temporarily owns DOM focus while an evicted item is restored.
  const gridElementRef = useRef<HTMLElement | null>(null);
  const pendingFocusIndexRef = useRef<number | null>(null);
  const pendingNavigationRef = useRef<{
    command: MasonryNavigationCommand;
  } | null>(null);
  const isRecoveringFocusRef = useRef(false);
  const elementRefs = useRef<Map<number, HTMLElement>>(new Map());
  const keyboardFocusElementRef = useRef<HTMLElement | null>(null);
  // Preserve a layout-space row line until vertical or external navigation resets it.
  const horizontalAnchorRef = useRef<{
    position: number;
    lanes: number;
    currentItem: MasonryVirtualItem;
  } | null>(null);
  const internalFocusIndexRef = useRef<number | null>(null);
  const pendingPageFocusCleanupRef = useRef<(() => void) | null>(null);

  const focusKeyboardElement = useCallback((element: HTMLElement) => {
    if (keyboardFocusElementRef.current !== element) {
      keyboardFocusElementRef.current?.removeAttribute(
        KEYBOARD_FOCUS_ATTRIBUTE,
      );
      element.setAttribute(KEYBOARD_FOCUS_ATTRIBUTE, "");
      keyboardFocusElementRef.current = element;
    }
    element.focus(KEYBOARD_FOCUS_OPTIONS);
  }, []);

  const setGridRef = useCallback((element: HTMLElement | null) => {
    gridElementRef.current = element;
    if (!element) {
      pendingPageFocusCleanupRef.current?.();
      pendingPageFocusCleanupRef.current = null;
      keyboardFocusElementRef.current?.removeAttribute(
        KEYBOARD_FOCUS_ATTRIBUTE,
      );
      keyboardFocusElementRef.current = null;
      isRecoveringFocusRef.current = false;
      pendingNavigationRef.current = null;
      pendingFocusIndexRef.current = null;
      internalFocusIndexRef.current = null;
    }
  }, []);

  // Register rendered focus targets and complete deferred focus when one mounts.
  const setLinkRef = useCallback(
    (el: HTMLElement | null, itemIndex: number) => {
      if (el) {
        elementRefs.current.set(itemIndex, el);
        const isPendingNavigationSource =
          pendingNavigationRef.current !== null &&
          focusedIndexRef.current === itemIndex;
        if (
          pendingFocusIndexRef.current === itemIndex &&
          !isPendingNavigationSource
        ) {
          pendingFocusIndexRef.current = null;
          const gridElement = gridElementRef.current;
          const activeElement = gridElement?.ownerDocument.activeElement;
          const galleryOwnsFocus =
            activeElement === gridElement ||
            (activeElement !== null &&
              activeElement !== undefined &&
              gridElement?.contains(activeElement));
          const canRestoreFocus =
            internalFocusIndexRef.current === itemIndex && galleryOwnsFocus;
          if (canRestoreFocus) {
            focusKeyboardElement(el);
          }
          if (internalFocusIndexRef.current === itemIndex || !canRestoreFocus) {
            internalFocusIndexRef.current = null;
          }
          if (!canRestoreFocus) {
            isRecoveringFocusRef.current = false;
          }
        }
      } else {
        const registeredElement = elementRefs.current.get(itemIndex);
        const gridElement = gridElementRef.current;
        if (
          registeredElement?.ownerDocument.activeElement ===
            registeredElement &&
          focusedIndexRef.current === itemIndex &&
          gridElement?.isConnected
        ) {
          // Preserve keyboard input when virtualization removes the active link.
          isRecoveringFocusRef.current = true;
          pendingNavigationRef.current = null;
          pendingFocusIndexRef.current = itemIndex;
          internalFocusIndexRef.current = itemIndex;
          gridElement.focus({ preventScroll: true });
        }
        if (keyboardFocusElementRef.current === registeredElement) {
          registeredElement.removeAttribute(KEYBOARD_FOCUS_ATTRIBUTE);
          keyboardFocusElementRef.current = null;
        }
        elementRefs.current.delete(itemIndex);
      }
    },
    [focusKeyboardElement],
  );

  // Clamp positional focus when the collection shrinks past the current index.
  useEffect(() => {
    if (focusedIndex === null || focusedIndex < totalItems) return;
    const fallbackIndex = totalItems > 0 ? totalItems - 1 : null;
    focusedIndexRef.current = fallbackIndex;
    setFocusedIndex(fallbackIndex);
    horizontalAnchorRef.current = null;
    isRecoveringFocusRef.current = false;
    pendingNavigationRef.current = null;
    internalFocusIndexRef.current = null;
    if (
      pendingFocusIndexRef.current !== null &&
      pendingFocusIndexRef.current >= totalItems
    ) {
      pendingFocusIndexRef.current = null;
    }

    if (fallbackIndex !== null) {
      const fallbackElement = elementRefs.current.get(fallbackIndex);
      if (fallbackElement) {
        internalFocusIndexRef.current = fallbackIndex;
        focusKeyboardElement(fallbackElement);
      } else {
        pendingFocusIndexRef.current = fallbackIndex;
        internalFocusIndexRef.current = fallbackIndex;
        scrollToIndex?.(fallbackIndex, {
          align: "auto",
          behavior: "auto",
        });
      }
    }
  }, [focusKeyboardElement, focusedIndex, scrollToIndex, totalItems]);

  const handleItemFocus = useCallback(
    (itemIndex: number) => {
      if (itemIndex < 0 || itemIndex >= totalItems) return;

      const isInternalFocus = internalFocusIndexRef.current === itemIndex;
      if (isInternalFocus) {
        internalFocusIndexRef.current = null;
      } else {
        pendingPageFocusCleanupRef.current?.();
        pendingPageFocusCleanupRef.current = null;
        internalFocusIndexRef.current = null;
        keyboardFocusElementRef.current?.removeAttribute(
          KEYBOARD_FOCUS_ATTRIBUTE,
        );
        keyboardFocusElementRef.current = null;
        horizontalAnchorRef.current = null;
        if (
          pendingFocusIndexRef.current !== null &&
          pendingFocusIndexRef.current !== itemIndex
        ) {
          pendingFocusIndexRef.current = null;
        }
      }

      isRecoveringFocusRef.current = false;
      pendingNavigationRef.current = null;
      focusedIndexRef.current = itemIndex;
      setFocusedIndex(itemIndex);
    },
    [totalItems],
  );

  const focusIndex = useCallback(
    (nextIndex: number, immediate: boolean) => {
      focusedIndexRef.current = nextIndex;
      setFocusedIndex(nextIndex);

      const nextEl = elementRefs.current.get(nextIndex);
      if (nextEl) {
        // Focus a mounted target directly and reveal it within the viewport.
        internalFocusIndexRef.current = nextIndex;
        focusKeyboardElement(nextEl);
        if (internalFocusIndexRef.current === nextIndex) {
          internalFocusIndexRef.current = null;
        }
        nextEl.scrollIntoView({
          behavior: immediate ? "instant" : "smooth",
          block: "nearest",
        });
      } else if (scrollToIndex) {
        // Mount a virtualized target; setLinkRef completes focus afterward.
        pendingFocusIndexRef.current = nextIndex;
        internalFocusIndexRef.current = nextIndex;
        const gridElement = gridElementRef.current;
        const activeElement = gridElement?.ownerDocument.activeElement;
        const galleryOwnsFocus =
          activeElement === gridElement ||
          (activeElement !== null &&
            activeElement !== undefined &&
            gridElement?.contains(activeElement));
        if (gridElement && galleryOwnsFocus) {
          isRecoveringFocusRef.current = true;
          if (activeElement !== gridElement) {
            gridElement.focus({ preventScroll: true });
          }
        }
        scrollToIndex(nextIndex, {
          align: "auto",
          behavior: immediate ? "auto" : "smooth",
        });
      }
    },
    [focusKeyboardElement, scrollToIndex],
  );

  // Focus the first visible lane item whose focus ring clears sticky UI.
  const focusTopmostVisibleItemInLane = useCallback(
    (lane: number) => {
      const gridElement = gridElementRef.current;
      const activeElement = gridElement?.ownerDocument.activeElement;
      if (
        !gridElement ||
        !activeElement ||
        (activeElement !== gridElement && !gridElement.contains(activeElement))
      ) {
        return;
      }

      const viewportHeight =
        gridElement.ownerDocument.defaultView?.innerHeight ??
        gridElement.ownerDocument.documentElement.clientHeight;
      let firstVisible:
        | { item: MasonryVirtualItem; element: HTMLElement; top: number }
        | undefined;
      let firstWithClearTop:
        | { item: MasonryVirtualItem; element: HTMLElement; top: number }
        | undefined;

      for (const item of virtualItemsRef.current) {
        if (item.lane !== lane) continue;
        const element = elementRefs.current.get(item.index);
        if (!element) continue;
        const rect = element.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= viewportHeight) continue;

        if (
          !firstVisible ||
          rect.top < firstVisible.top ||
          (rect.top === firstVisible.top &&
            item.start < firstVisible.item.start)
        ) {
          firstVisible = { item, element, top: rect.top };
        }

        const scrollMarginTop = Number.parseFloat(
          element.ownerDocument.defaultView?.getComputedStyle(element)
            .scrollMarginTop ?? "0",
        );
        const topInset = Number.isFinite(scrollMarginTop) ? scrollMarginTop : 0;
        if (
          rect.top >= topInset &&
          (!firstWithClearTop ||
            rect.top < firstWithClearTop.top ||
            (rect.top === firstWithClearTop.top &&
              item.start < firstWithClearTop.item.start))
        ) {
          firstWithClearTop = { item, element, top: rect.top };
        }
      }

      const candidate = firstWithClearTop ?? firstVisible;
      if (!candidate) return;

      pendingNavigationRef.current = null;
      pendingFocusIndexRef.current = null;
      isRecoveringFocusRef.current = false;
      horizontalAnchorRef.current = null;
      focusedIndexRef.current = candidate.item.index;
      setFocusedIndex(candidate.item.index);
      internalFocusIndexRef.current = candidate.item.index;
      focusKeyboardElement(candidate.element);
      if (internalFocusIndexRef.current === candidate.item.index) {
        internalFocusIndexRef.current = null;
      }
    },
    [focusKeyboardElement],
  );

  // Wait for native Page Up/Down scrolling to settle before moving focus.
  const schedulePageNavigationFocus = useCallback(
    (lane: number) => {
      pendingPageFocusCleanupRef.current?.();

      const gridElement = gridElementRef.current;
      if (!gridElement) return;
      const ownerDocument = gridElement.ownerDocument;
      const ownerWindow = ownerDocument.defaultView;
      if (!ownerWindow) return;
      const navigationWindow: Window = ownerWindow;

      let completed = false;
      let sawScroll = false;
      const initialScrollX = navigationWindow.scrollX;
      const initialScrollY = navigationWindow.scrollY;
      let noScrollTimeout = 0;
      let fallbackTimeout = 0;

      function handleScroll() {
        sawScroll = true;
      }
      function cleanup() {
        navigationWindow.removeEventListener("scroll", handleScroll);
        ownerDocument.removeEventListener("scrollend", complete);
        navigationWindow.removeEventListener("scrollend", complete);
        navigationWindow.clearTimeout(noScrollTimeout);
        navigationWindow.clearTimeout(fallbackTimeout);
      }
      function complete() {
        if (completed) return;
        completed = true;
        cleanup();
        if (pendingPageFocusCleanupRef.current === cleanup) {
          pendingPageFocusCleanupRef.current = null;
        }
        focusTopmostVisibleItemInLane(lane);
      }

      navigationWindow.addEventListener("scroll", handleScroll, {
        passive: true,
      });
      ownerDocument.addEventListener("scrollend", complete);
      navigationWindow.addEventListener("scrollend", complete);
      noScrollTimeout = navigationWindow.setTimeout(() => {
        if (
          !sawScroll &&
          navigationWindow.scrollX === initialScrollX &&
          navigationWindow.scrollY === initialScrollY
        ) {
          complete();
        }
      }, 150);
      fallbackTimeout = navigationWindow.setTimeout(complete, 1_000);
      pendingPageFocusCleanupRef.current = cleanup;
    },
    [focusTopmostVisibleItemInLane],
  );

  const executeNavigation = useCallback(
    (command: MasonryNavigationCommand, immediate: boolean) => {
      if (!lanes) return false;

      if (command === "focusFirst" || command === "focusLast") {
        horizontalAnchorRef.current = null;
        const nextIndex = command === "focusFirst" ? 0 : totalItems - 1;
        if (
          nextIndex < 0 ||
          nextIndex >= totalItems ||
          nextIndex === focusedIndexRef.current
        ) {
          return false;
        }
        focusIndex(nextIndex, immediate);
        return true;
      }

      const currentIndex =
        focusedIndexRef.current ??
        (virtualItemsRef.current.length > 0
          ? virtualItemsRef.current[0].index
          : 0);
      if (currentIndex < 0 || currentIndex >= totalItems) return false;

      const currentItem = virtualItemsRef.current.find(
        (item) => item.index === currentIndex,
      );
      if (!currentItem) return false;

      const isHorizontal = command === "focusLeft" || command === "focusRight";
      let horizontalAnchorPosition: number | undefined;

      if (isHorizontal) {
        const anchor = horizontalAnchorRef.current;
        const hasCurrentGeometry =
          anchor?.lanes === lanes &&
          anchor.currentItem.index === currentItem.index &&
          anchor.currentItem.lane === currentItem.lane &&
          anchor.currentItem.start === currentItem.start &&
          anchor.currentItem.size === currentItem.size;

        if (hasCurrentGeometry) {
          horizontalAnchorPosition = anchor.position;
        } else {
          horizontalAnchorPosition = currentItem.start + currentItem.size / 2;
          horizontalAnchorRef.current = {
            position: horizontalAnchorPosition,
            lanes,
            currentItem: { ...currentItem },
          };
        }
      } else {
        horizontalAnchorRef.current = null;
      }

      const nextIndex = getMasonryNavigationTargetIndex({
        command,
        currentItem,
        virtualItems: virtualItemsRef.current,
        lanes,
        totalItems,
        horizontalAnchorPosition,
      });

      if (nextIndex === null || nextIndex === currentIndex) return false;

      if (isHorizontal && horizontalAnchorRef.current) {
        const nextItem = virtualItemsRef.current.find(
          (item) => item.index === nextIndex,
        );
        if (nextItem) {
          horizontalAnchorRef.current.currentItem = { ...nextItem };
        }
      }

      focusIndex(nextIndex, immediate);
      return true;
    },
    [focusIndex, lanes, totalItems],
  );

  const replayPendingNavigation = useCallback(() => {
    const pendingNavigation = pendingNavigationRef.current;
    const currentIndex = focusedIndexRef.current;
    const gridElement = gridElementRef.current;
    if (!pendingNavigation || currentIndex === null || !gridElement) {
      return false;
    }

    if (gridElement.ownerDocument.activeElement !== gridElement) {
      pendingNavigationRef.current = null;
      isRecoveringFocusRef.current = false;
      pendingFocusIndexRef.current = null;
      internalFocusIndexRef.current = null;
      return false;
    }

    const currentItem = virtualItemsRef.current.find(
      (item) => item.index === currentIndex,
    );
    if (!currentItem) return false;

    pendingNavigationRef.current = null;
    isRecoveringFocusRef.current = false;
    pendingFocusIndexRef.current = null;
    internalFocusIndexRef.current = null;
    // Avoid evicting a newly focused overscan target during smooth scrolling.
    if (!executeNavigation(pendingNavigation.command, true)) {
      isRecoveringFocusRef.current = true;
      focusIndex(currentIndex, true);
    }
    return true;
  }, [executeNavigation, focusIndex]);

  // Retry when restored geometry enters the virtual window.
  useEffect(() => {
    if (pendingNavigationRef.current) {
      replayPendingNavigation();
    }
  }, [replayPendingNavigation, virtualItems]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!lanes) return;
    // React portal events bubble through the grid even when the menu is outside it.
    if (e.target instanceof Node && !e.currentTarget.contains(e.target)) return;
    if (shouldIgnoreKeyboardEvent(e.nativeEvent)) return;

    const command = resolveThumbnailGalleryCommand(e);
    if (
      command === null ||
      command === "openFocused" ||
      command === "openContextMenu"
    ) {
      return;
    }

    if (command === "focusPageUp" || command === "focusPageDown") {
      const currentIndex = focusedIndexRef.current;
      const currentItem = virtualItemsRef.current.find(
        (item) => item.index === currentIndex,
      );
      const currentElement =
        currentIndex === null
          ? undefined
          : elementRefs.current.get(currentIndex);
      if (
        currentItem &&
        currentElement?.ownerDocument.activeElement === currentElement
      ) {
        horizontalAnchorRef.current = null;
        schedulePageNavigationFocus(currentItem.lane);
      }
      return;
    }

    pendingPageFocusCleanupRef.current?.();
    pendingPageFocusCleanupRef.current = null;

    const isArrowCommand =
      command === "focusLeft" ||
      command === "focusRight" ||
      command === "focusUp" ||
      command === "focusDown";

    if (isRecoveringFocusRef.current && isArrowCommand) {
      e.preventDefault();
      if (pendingNavigationRef.current) return;

      pendingNavigationRef.current = {
        command,
      };
      if (replayPendingNavigation()) return;

      const recoveryIndex = focusedIndexRef.current;
      if (recoveryIndex !== null && scrollToIndex) {
        scrollToIndex(recoveryIndex, {
          align: "auto",
          behavior: "auto",
        });
      } else {
        pendingNavigationRef.current = null;
      }
      return;
    }

    if (isRecoveringFocusRef.current) {
      isRecoveringFocusRef.current = false;
      pendingNavigationRef.current = null;
    }

    if (executeNavigation(command, e.repeat)) {
      e.preventDefault();
    }
  };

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

  // Keep one rendered item in the tab order when logical focus is off-screen.
  const getTabIndex = (itemIndex: number) =>
    itemIndex === tabbableIndex ? 0 : -1;

  return {
    focusedIndex,
    setGridRef,
    setLinkRef,
    handleKeyDown,
    handleItemFocus,
    getTabIndex,
  };
}
