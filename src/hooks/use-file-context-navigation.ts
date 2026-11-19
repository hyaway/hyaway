// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import type { FloatingFooterAction } from "@/components/page-shell/page-floating-footer";
import type { ImageSwipeNavigation } from "@/components/file-detail/viewers/use-image-swipe";
import { usePrefetchFileImage } from "@/hooks/use-url-with-api-key";
import { useGetSingleFileMetadata } from "@/integrations/hydrus-api/queries/manage-files";
import { shouldIgnoreKeyboardEvent } from "@/lib/keyboard-utils";

export const KEYBOARD_NAVIGATION_INTERVAL_MS = 50;

export interface FileContextNavigationOptions {
  /** The current file ID being viewed */
  fileId: number;
  /** The list of file IDs in the current context (gallery/page) */
  fileIds: Array<number> | undefined;
  /** Whether the context is still loading */
  isLoading: boolean;
  /** Whether there was an error loading the context */
  isError: boolean;
  /** Route path for navigating to a file in this context, e.g., "/recently-trashed/$fileId" */
  contextRoute: string;
  /** Function to build route params for a given fileId */
  buildParams: (fileId: number) => Record<string, string>;
}

export interface FileContextNavigationResult {
  /** Actions for prev/next navigation to add to footer */
  navActions: Array<FloatingFooterAction>;
  imageNavigation: ImageSwipeNavigation;
  /** Whether we should redirect to the fallback route */
  shouldFallback: boolean;
  /** Current position in the list (1-indexed) */
  currentPosition: number | null;
  /** Total count of files in context */
  totalCount: number;
}

/**
 * Hook to manage prev/next navigation within a gallery/page context.
 *
 * When the context can't be loaded or the file isn't in the list,
 * it signals that the route should redirect to /file/$fileId.
 */
export function useFileContextNavigation({
  fileId,
  fileIds,
  isLoading,
  isError,
  contextRoute,
  buildParams,
}: FileContextNavigationOptions): FileContextNavigationResult {
  const navigate = useNavigate();
  const lastKeyboardNavigationRef = useRef<number | null>(null);
  const keyboardFrameRef = useRef<number | null>(null);
  const keyboardTargetRef = useRef<number | null>(null);
  const cancelKeyboardFrame = useCallback(() => {
    if (keyboardFrameRef.current !== null) {
      cancelAnimationFrame(keyboardFrameRef.current);
      keyboardFrameRef.current = null;
    }
    keyboardTargetRef.current = null;
  }, []);

  // Discard repeats queued for a file/context that is no longer being viewed.
  useEffect(
    () => cancelKeyboardFrame,
    [cancelKeyboardFrame, contextRoute, fileId],
  );

  // O(1) lookup instead of O(n) indexOf on every render
  const indexMap = useMemo(() => {
    if (!fileIds) return null;
    const map = new Map<number, number>();
    for (let i = 0; i < fileIds.length; i++) {
      map.set(fileIds[i], i);
    }
    return map;
  }, [fileIds]);

  const currentIndex = indexMap?.get(fileId) ?? -1;
  const prevId = currentIndex > 0 ? fileIds![currentIndex - 1] : null;
  const nextId =
    fileIds && currentIndex >= 0 && currentIndex < fileIds.length - 1
      ? fileIds[currentIndex + 1]
      : null;

  // Determine if we should fallback to /file/$fileId
  const shouldFallback = isLoading
    ? false
    : isError
      ? true
      : fileIds && currentIndex === -1
        ? true
        : false;

  // Perform the fallback redirect
  useEffect(() => {
    if (shouldFallback) {
      navigate({
        to: "/file/$fileId",
        params: { fileId: String(fileId) },
        replace: true,
      });
    }
  }, [shouldFallback, fileId, navigate]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyboardEvent(event)) return;

      const direction =
        event.key === "[" || event.key === "{"
          ? "previous"
          : event.key === "]" || event.key === "}"
            ? "next"
            : null;
      if (!direction) return;
      const targetId = direction === "previous" ? prevId : nextId;
      if (targetId === null) return;
      event.preventDefault();
      // Discrete presses bypass repeat throttling and run immediately. Cancel any
      // queued repeat so it cannot override this newer navigation intent.
      if (!event.repeat) {
        cancelKeyboardFrame();
        lastKeyboardNavigationRef.current = performance.now();
        navigate({
          to: contextRoute,
          params: buildParams(targetId),
          replace: true,
        });
        return;
      }
      // Everything below handles held-key repeats only. Within a pending frame,
      // keep the latest target instead of scheduling another navigation.
      if (keyboardFrameRef.current !== null) {
        keyboardTargetRef.current = targetId;
        return;
      }
      const time = performance.now();
      const last = lastKeyboardNavigationRef.current;
      // Cap held-key navigation at roughly 14 files/second (50 + 20 ms).
      // Repeats inside this window are dropped, not queued for later.
      if (last !== null && time - last < KEYBOARD_NAVIGATION_INTERVAL_MS + 20)
        return;
      keyboardTargetRef.current = targetId;
      keyboardFrameRef.current = requestAnimationFrame(() => {
        keyboardFrameRef.current = null;
        const pendingTarget = keyboardTargetRef.current;
        keyboardTargetRef.current = null;
        if (pendingTarget === null) return;
        // Start the next throttle window when navigation actually runs.
        lastKeyboardNavigationRef.current = performance.now();
        navigate({
          to: contextRoute,
          params: buildParams(pendingTarget),
          replace: true,
        });
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    buildParams,
    cancelKeyboardFrame,
    contextRoute,
    navigate,
    nextId,
    prevId,
  ]);

  // Prefetch metadata for adjacent files so navigation feels instant
  const { data: prevData } = useGetSingleFileMetadata(prevId ?? 0);
  const { data: nextData } = useGetSingleFileMetadata(nextId ?? 0);

  // Prefetch actual image into browser cache once metadata is available
  usePrefetchFileImage(prevData);
  usePrefetchFileImage(nextData);

  const navActions: Array<FloatingFooterAction> = [
    {
      id: "nav-prev",
      label: "Previous",
      icon: IconChevronLeft,
      title: "Previous file ( [ )",
      onClick: () => {
        if (prevId !== null) {
          cancelKeyboardFrame();
          navigate({
            to: contextRoute,
            params: buildParams(prevId),
            replace: true,
          });
        }
      },
      disabled: prevId === null,
    },
    {
      id: "nav-next",
      label: "Next",
      icon: IconChevronRight,
      title: "Next file ( ] )",
      onClick: () => {
        if (nextId !== null) {
          cancelKeyboardFrame();
          navigate({
            to: contextRoute,
            params: buildParams(nextId),
            replace: true,
          });
        }
      },
      disabled: nextId === null,
    },
  ];

  return {
    navActions,
    imageNavigation: {
      previous: prevId === null ? null : { fileId: prevId, metadata: prevData },
      next: nextId === null ? null : { fileId: nextId, metadata: nextData },
      getAdjacent: (sourceId, direction) => {
        const index = indexMap?.get(sourceId);
        if (index === undefined || !fileIds) return null;
        const adjacentIndex = index + (direction === "previous" ? -1 : 1);
        if (adjacentIndex < 0 || adjacentIndex >= fileIds.length) return null;
        const adjacentId = fileIds[adjacentIndex];
        return {
          fileId: adjacentId,
          metadata:
            adjacentId === prevId
              ? prevData
              : adjacentId === nextId
                ? nextData
                : undefined,
        };
      },
      navigate: (targetId) => {
        cancelKeyboardFrame();
        return navigate({
          to: contextRoute,
          params: buildParams(targetId),
          replace: true,
        });
      },
    },
    shouldFallback,
    currentPosition: currentIndex >= 0 ? currentIndex + 1 : null,
    totalCount: fileIds?.length ?? 0,
  };
}
