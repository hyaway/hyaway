// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, useMotionValue } from "motion/react";
import { toast } from "sonner";
import {
  supportsElementFullscreen,
  useViewerMode,
} from "@/components/file-detail/viewers/use-viewer-mode";
import {
  getBindingForDirection,
  getValidSwipeBindings,
  useReviewGesturesEnabled,
  useReviewImmersiveMode,
  useReviewSettingsActions,
  useReviewSwipeBindings,
} from "@/stores/review-settings-store";
import {
  isActiveReviewFile,
  useReviewQueueActions,
  useReviewQueueCurrentFileId,
  useReviewQueueCurrentIndex,
  useReviewQueueFileIds,
  useReviewQueueHistory,
  useReviewQueueNextFileIds,
  useReviewQueueSources,
} from "@/stores/review-queue-store";
import {
  getCachedSingleFileMetadata,
  hideFileIdsInViewCaches,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { useFileManagementActions } from "@/hooks/use-file-management-actions";
import { useFileRatingActions } from "@/hooks/use-file-rating-actions";
import { getFileManagementChange } from "@/lib/file-management-operations";
import { mutationTargetsFile } from "@/lib/file-mutation-targets";
import { useHydrusHideFromViewOptions } from "@/integrations/hydrus-api/queries/options";
import { useCanEditFileRatings } from "@/integrations/hydrus-api/queries/ratings";
import { useLocalTagServices } from "@/integrations/hydrus-api/queries/services";
import {
  useCanEditFileTags,
  useUpdateFileTagsMutation,
} from "@/integrations/hydrus-api/queries/tags";
import { useRatingServices } from "@/integrations/hydrus-api/queries/use-rating-services";
import { singleFileMetadataOptions } from "@/integrations/hydrus-api/queries/file-metadata-query-options";
import { useReadOnlyRatingServiceKeys } from "@/stores/ratings-settings-store";
import { usePrefetchFileImage } from "@/hooks/use-url-with-api-key";
import { useImageBackgroundCycle } from "@/hooks/use-image-background-cycle";
import { useFillCanvasBackground } from "@/stores/file-viewer-settings-store";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { isImageProjectFile } from "@/lib/mime-utils";
import {
  executeSecondaryTagActions,
  getReviewUndoTagUpdates,
} from "./review-tag-actions";
import { executeSecondaryRatingActions } from "./review-rating-actions";
import {
  getReviewUndoFileOperation,
  shouldHideFromViewAfterReviewAction,
} from "./review-file-actions";
import { useReviewKeyboardShortcuts } from "./use-review-keyboard-shortcuts";
import { ReviewCardContent } from "./review-card-content";
import { ReviewSwipeCard } from "./review-swipe-card";
import type { ValidSwipeBindings } from "@/stores/review-settings-store";
import type {
  PreviousFileState,
  RestoreData,
} from "@/stores/review-queue-store";
import type { ReviewSwipeGrowth, SwipeDirection } from "./review-swipe-card";

/** Current card and one full-size preview */
const VISIBLE_CARD_COUNT = 2;
/** Number of next cards to prefetch metadata for */
const PREFETCH_COUNT = 3;

/** Card dimensions for threshold calculations */
export interface CardSize {
  width: number;
  height: number;
}

/** Container that measures deck size once and passes it to children */
function DeckContainer({
  children,
  style,
  containerRef,
}: {
  children: (cardSize: CardSize) => React.ReactNode;
  style?: React.CSSProperties;
  containerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [cardSize, setCardSize] = useState<CardSize>({ width: 0, height: 0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      setCardSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef]);

  return (
    <div
      ref={containerRef}
      style={style}
      className="bg-background relative h-full w-full"
      data-review-deck
    >
      {children(cardSize)}
    </div>
  );
}

export function useReviewBindings() {
  const bindings = useReviewSwipeBindings();

  // Rating services (for filtering orphaned actions)
  const {
    ratingServices,
    ratingServicesByKey,
    isFetched: ratingServicesFetched,
  } = useRatingServices();
  const {
    localTagServices,
    localTagServicesByKey,
    isFetched: localTagServicesFetched,
  } = useLocalTagServices();
  const canEditRatings = useCanEditFileRatings();
  const canEditTags = useCanEditFileTags();
  const readOnlyRatingServiceKeys = useReadOnlyRatingServiceKeys();
  const validRatingServiceKeys = useMemo(
    () =>
      new Set(
        ratingServices
          .filter(([key]) => !readOnlyRatingServiceKeys.has(key))
          .map(([key]) => key),
      ),
    [ratingServices, readOnlyRatingServiceKeys],
  );
  const validLocalTagServiceKeys = useMemo(
    () => new Set(localTagServices.map(([key]) => key)),
    [localTagServices],
  );
  const editableBindings = useMemo(() => {
    return getValidSwipeBindings(bindings, {
      canEditFileRatings: canEditRatings,
      canEditFileTags: canEditTags,
      localTagServicesByKey: localTagServicesFetched
        ? localTagServicesByKey
        : undefined,
      ratingServicesByKey: ratingServicesFetched
        ? ratingServicesByKey
        : undefined,
      readOnlyRatingServiceKeys,
    });
  }, [
    bindings,
    canEditRatings,
    canEditTags,
    localTagServicesByKey,
    localTagServicesFetched,
    ratingServicesByKey,
    ratingServicesFetched,
    readOnlyRatingServiceKeys,
  ]);

  return {
    bindings: editableBindings,
    canEditRatings,
    canEditTags,
    validRatingServiceKeys,
    validLocalTagServiceKeys,
  };
}

export function useReviewSwipeDeck() {
  const fileIds = useReviewQueueFileIds();
  const currentIndex = useReviewQueueCurrentIndex();
  const currentFileId = useReviewQueueCurrentFileId();
  const history = useReviewQueueHistory();
  const reviewSources = useReviewQueueSources();
  const nextFileIds = useReviewQueueNextFileIds(PREFETCH_COUNT);
  const { data: warmImageMetadata } = useGetSingleFileMetadata(
    nextFileIds[1] ?? 0,
  );
  usePrefetchFileImage(warmImageMetadata);
  const { recordAction, undo } = useReviewQueueActions();
  const queryClient = useQueryClient();
  const { run: executeFileOperation } = useFileManagementActions();
  const { setRating: executeRating, getError: getRatingError } =
    useFileRatingActions();
  const { mutate: updateTags } = useUpdateFileTagsMutation();
  const { hideFilteredFiles, hideFilteredFilesEvenWhenSkipped } =
    useHydrusHideFromViewOptions();
  const {
    bindings: editableBindings,
    canEditTags,
    validLocalTagServiceKeys,
  } = useReviewBindings();

  // Current file metadata
  const { data: currentMetadata } = useGetSingleFileMetadata(
    currentFileId ?? 0,
  );

  // Exit animation state - track exiting cards to keep them rendered
  const [exitingCards, setExitingCards] = useState<Map<number, SwipeDirection>>(
    new Map(),
  );

  // When true, skip exit + stack animations (set by keyboard/footer, cleared by gesture swipes)
  const skipAnimationRef = useRef(false);

  // Prefetch next cards' metadata
  useEffect(() => {
    for (const fileId of nextFileIds) {
      queryClient.prefetchQuery({
        ...singleFileMetadataOptions(fileId),
        staleTime: 30 * 1000,
      });
    }
  }, [nextFileIds, queryClient]);

  // Determine previous state for undo purposes
  const getFileState = useCallback((): PreviousFileState => {
    if (currentFileId === undefined) return null;
    const metadata = getCachedSingleFileMetadata(queryClient, currentFileId);
    if (!metadata) return null;
    if (metadata.is_trashed) return "trashed";
    if (metadata.is_inbox) return "inbox";
    return "archived";
  }, [currentFileId, queryClient]);

  // Perform undo action (separate from swipe since undo doesn't animate current card)
  const performUndo = useCallback(() => {
    if (history.length === 0 || !isActiveReviewFile(currentFileId))
      return false;

    const pendingEntry = history.at(-1);
    if (!pendingEntry) return false;
    const reverseOperation = getReviewUndoFileOperation(
      pendingEntry.fileAction,
      pendingEntry.restore.fileState,
      pendingEntry.restore.fileActionDispatched,
    );
    for (const rating of pendingEntry.restore.ratings ?? []) {
      const error = getRatingError(
        {
          type: "set",
          serviceKey: rating.serviceKey,
          value: rating.previousValue,
        },
        pendingEntry.fileId,
      );
      if (error) {
        toast.error(error);
        return false;
      }
    }
    const tagUpdates = getReviewUndoTagUpdates(pendingEntry.restore.tags ?? []);
    if (tagUpdates.length) {
      if (!canEditTags) {
        toast.error("No permission to edit file tags.");
        return false;
      }
      if (
        tagUpdates.some((tag) => !validLocalTagServiceKeys.has(tag.serviceKey))
      ) {
        toast.error("A tag service required for Undo is unavailable.");
        return false;
      }
      if (
        queryClient.isMutating({
          mutationKey: ["updateFileTags"],
          predicate: (mutation) =>
            mutationTargetsFile(mutation.state.variables, pendingEntry.fileId),
        })
      ) {
        toast.error("A tag operation is already in progress for this file.");
        return false;
      }
    }
    if (reverseOperation) {
      const result = executeFileOperation(
        reverseOperation,
        pendingEntry.fileId,
      );
      if (!result) return false;
    }

    const lastEntry = undo();
    if (lastEntry) {
      const { restore } = lastEntry;

      // Reverse rating actions
      for (const rating of restore.ratings ?? []) {
        executeRating(
          {
            type: "set",
            serviceKey: rating.serviceKey,
            value: rating.previousValue,
          },
          lastEntry.fileId,
        );
      }

      if (tagUpdates.length)
        updateTags({ file_id: lastEntry.fileId, changes: tagUpdates });
    }
    return !!lastEntry;
  }, [
    currentFileId,
    history,
    undo,
    executeFileOperation,
    executeRating,
    getRatingError,
    updateTags,
    canEditTags,
    validLocalTagServiceKeys,
    queryClient,
  ]);

  // Handle exit animation complete - remove card from exiting list
  const handleExitComplete = useCallback((fileId: number) => {
    setExitingCards((prev) => {
      const next = new Map(prev);
      next.delete(fileId);
      return next;
    });
  }, []);

  // Perform action based on swipe direction
  const handleSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (!isActiveReviewFile(currentFileId)) return false;

      const binding = getBindingForDirection(editableBindings, direction);
      // Undo path — reverse last action instead of advancing (no animation, instant swap)
      if (binding.fileAction === "undo") {
        return performUndo();
      }

      // Add to exiting cards to trigger exit animation
      setExitingCards((prev) => new Map(prev).set(currentFileId, direction));

      // Execute primary file action
      const fileState = getFileState();
      const metadata = getCachedSingleFileMetadata(queryClient, currentFileId);
      const permanentlyDeleted =
        metadata?.is_deleted && metadata.is_trashed === false;
      if (permanentlyDeleted && binding.fileAction !== "skip")
        toast.error("This file is permanently deleted.");
      const fileResult =
        binding.fileAction === "skip" ||
        permanentlyDeleted ||
        getFileManagementChange(binding.fileAction, metadata ?? {}) ===
          "unchanged"
          ? false
          : executeFileOperation(binding.fileAction, currentFileId);

      if (
        shouldHideFromViewAfterReviewAction(binding.fileAction, {
          hideFilteredFiles,
          hideFilteredFilesEvenWhenSkipped,
        })
      ) {
        hideFileIdsInViewCaches(queryClient, [currentFileId], reviewSources);
      }

      // Execute secondary actions and collect restore data
      const ratingsRestore = executeSecondaryRatingActions(
        binding.secondaryActions ?? [],
        currentFileId,
        executeRating,
      );
      const tagsRestore = executeSecondaryTagActions(
        binding.secondaryActions ?? [],
        currentFileId,
        metadata,
        validLocalTagServiceKeys,
        canEditTags,
        updateTags,
      );

      // Record the action in history (always record, even if unchanged)
      const restore: RestoreData = {
        fileState,
        fileActionDispatched: fileResult,
        ratings: ratingsRestore.length > 0 ? ratingsRestore : undefined,
        tags: tagsRestore.length > 0 ? tagsRestore : undefined,
      };
      recordAction({
        fileId: currentFileId,
        direction,
        fileAction: binding.fileAction,
        restore,
      });
      return true;
    },
    [
      currentFileId,
      currentMetadata,
      editableBindings,
      getFileState,
      recordAction,
      executeFileOperation,
      executeRating,
      updateTags,
      validLocalTagServiceKeys,
      canEditTags,
      queryClient,
      reviewSources,
      hideFilteredFiles,
      hideFilteredFilesEvenWhenSkipped,
      history.length,
      performUndo,
    ],
  );

  const immersiveMode = useReviewImmersiveMode();
  const { setImmersiveMode } = useReviewSettingsActions();
  const toggleImmersive = useCallback(
    () => setImmersiveMode(!immersiveMode),
    [setImmersiveMode, immersiveMode],
  );

  // Keyboard shortcuts
  const handleInstantSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (!isActiveReviewFile(currentFileId)) return false;
      skipAnimationRef.current = true;
      return handleSwipe(direction);
    },
    [currentFileId, handleSwipe],
  );
  useReviewKeyboardShortcuts(
    handleInstantSwipe,
    performUndo,
    toggleImmersive,
    `${currentIndex}:${currentFileId ?? "complete"}`,
    currentFileId !== undefined,
  );

  // Gesture swipe from card drag — resets skip flag so animations play
  const handleGestureSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (!isActiveReviewFile(currentFileId)) return;
      skipAnimationRef.current = false;
      handleSwipe(direction);
    },
    [currentFileId, handleSwipe],
  );

  // Get visible cards for the stack (current + next few)
  const visibleFileIds = fileIds.slice(
    currentIndex,
    currentIndex + VISIBLE_CARD_COUNT,
  );
  const gesturesEnabled =
    useReviewGesturesEnabled() && currentFileId !== undefined;

  return {
    visibleFileIds,
    exitingCards,
    gesturesEnabled,
    bindings: editableBindings,
    skipAnimationRef,
    canUndo: currentFileId !== undefined && history.length > 0,
    handleGestureSwipe,
    handleInstantSwipe,
    handleExitComplete,
    performUndo,
    currentMetadata,
  };
}

/** The actual visual deck component */
export function ReviewSwipeDeckVisual({
  visibleFileIds,
  exitingCards,
  gesturesEnabled,
  bindings,
  canUndo,
  skipAnimationRef,
  handleSwipe,
  handleExitComplete,
}: {
  visibleFileIds: Array<number>;
  exitingCards: Map<number, SwipeDirection>;
  gesturesEnabled: boolean;
  bindings: ValidSwipeBindings;
  canUndo: boolean;
  skipAnimationRef: React.RefObject<boolean>;
  handleSwipe: (direction: SwipeDirection) => void;
  handleExitComplete: (fileId: number) => void;
}) {
  const growth = useMotionValue<ReviewSwipeGrowth>({
    gestureId: 0,
    progress: 0,
  });
  const { fullscreenRootRef, viewerMode, toggleFullscreen } = useViewerMode();
  const canFullscreenDeck = supportsElementFullscreen();
  const [dragSourceId, setDragSourceId] = useState<number | null>(null);
  const { imageBackground, cycleImageBackground } = useImageBackgroundCycle();
  const background = useMemo(
    () => ({ imageBackground, cycleImageBackground }),
    [imageBackground, cycleImageBackground],
  );
  const fillCanvasBackground = useFillCanvasBackground();
  const currentFileId = visibleFileIds.at(0);
  const backgroundFileId =
    dragSourceId === currentFileId
      ? (visibleFileIds.at(1) ?? currentFileId)
      : currentFileId;
  const { data: backgroundMetadata } = useGetSingleFileMetadata(
    backgroundFileId ?? 0,
  );
  const averageColor = useMemo(
    () =>
      getAverageColorFromBlurhash(backgroundMetadata?.blurhash ?? undefined),
    [backgroundMetadata?.blurhash],
  );
  const isImageBackground =
    !!backgroundMetadata &&
    (backgroundMetadata.mime.startsWith("image/") ||
      isImageProjectFile(backgroundMetadata.mime));
  const viewportStyle: React.CSSProperties =
    fillCanvasBackground &&
    imageBackground === "average" &&
    isImageBackground &&
    averageColor
      ? { backgroundColor: averageColor }
      : {};
  const handleDragStateChange = useCallback(
    (fileId: number, dragging: boolean) => {
      setDragSourceId((current) =>
        dragging ? fileId : current === fileId ? null : current,
      );
    },
    [],
  );
  // Combine visible cards with exiting cards (exiting cards may not be in visible list anymore)
  const allVisibleFileIds = [...visibleFileIds];
  for (const exitingId of exitingCards.keys()) {
    if (!allVisibleFileIds.includes(exitingId)) {
      // Insert at front since exiting cards were the most recent top card
      allVisibleFileIds.unshift(exitingId);
    }
  }

  return (
    <DeckContainer style={viewportStyle} containerRef={fullscreenRootRef}>
      {(cardSize) => (
        <AnimatePresence>
          {allVisibleFileIds.map((fileId, index) => {
            const exitDirection = exitingCards.get(fileId);
            const isExiting = exitDirection != null;
            // Calculate stack index - exiting cards don't count toward stack position
            const nonExitingIndex = isExiting
              ? 0
              : allVisibleFileIds
                  .slice(0, index)
                  .filter((id) => !exitingCards.has(id)).length;
            // First non-exiting card is the interactive top card
            const isTopCard =
              !isExiting &&
              allVisibleFileIds.findIndex((id) => !exitingCards.has(id)) ===
                index;

            return (
              <ReviewSwipeCard
                key={fileId}
                fileId={fileId}
                isTop={isTopCard}
                stackIndex={nonExitingIndex}
                cardSize={cardSize}
                bindings={bindings}
                canUndo={canUndo}
                exitDirection={exitDirection}
                gesturesEnabled={gesturesEnabled}
                skipAnimationRef={skipAnimationRef}
                growth={growth}
                onSwipe={handleSwipe}
                onDragStateChange={handleDragStateChange}
                onExitComplete={() => handleExitComplete(fileId)}
              >
                {(contentRef) => (
                  <ReviewCardContent
                    fileId={fileId}
                    isTop={isTopCard}
                    isExiting={isExiting}
                    contentRef={contentRef}
                    background={background}
                    fullscreen={
                      canFullscreenDeck
                        ? viewerMode === "fullscreen"
                        : undefined
                    }
                    onFullscreenToggle={
                      canFullscreenDeck ? toggleFullscreen : undefined
                    }
                  />
                )}
              </ReviewSwipeCard>
            );
          })}
        </AnimatePresence>
      )}
    </DeckContainer>
  );
}
