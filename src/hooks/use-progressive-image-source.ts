// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";

export interface OptimizedViewerImage {
  url: string;
  width?: number;
  height?: number;
  onLoad: () => void;
  onError: () => void;
}

interface ProgressiveImageOptions {
  fileId: number;
  originalUrl: string;
  width?: number;
  height?: number;
  optimizedImage?: OptimizedViewerImage;
  enabled?: boolean;
  onOriginalLoad: () => void;
  onOriginalError: () => void;
}

interface OriginalRequest {
  fileId: number;
  requested: boolean;
  attempt: number;
  readyUrl: string | null;
  failedUrl: string | null;
}

export function useProgressiveImageSource(options: ProgressiveImageOptions) {
  const {
    fileId,
    originalUrl,
    width,
    height,
    optimizedImage,
    enabled = true,
  } = options;
  const optionsRef = useRef(options);
  useLayoutEffect(() => {
    optionsRef.current = options;
  });
  const [original, setOriginal] = useState<OriginalRequest>({
    fileId,
    requested: false,
    attempt: 0,
    readyUrl: null,
    failedUrl: null,
  });
  if (original.fileId !== fileId) {
    setOriginal({
      fileId,
      requested: false,
      attempt: 0,
      readyUrl: null,
      failedUrl: null,
    });
  }
  const hasOptimizedImage =
    !!optimizedImage &&
    optimizedImage.url !== originalUrl &&
    !!width &&
    !!height &&
    !!optimizedImage.width &&
    !!optimizedImage.height;
  const requested = original.fileId === fileId && original.requested;
  const ready = original.fileId === fileId && original.readyUrl === originalUrl;
  const requestOriginal = useCallback(() => {
    if (!hasOptimizedImage || optionsRef.current.enabled === false) return;
    setOriginal((current) =>
      current.fileId === fileId &&
      (!current.requested || current.failedUrl === originalUrl)
        ? {
            ...current,
            requested: true,
            failedUrl: null,
            attempt: current.requested ? current.attempt + 1 : current.attempt,
          }
        : current,
    );
  }, [fileId, originalUrl, hasOptimizedImage]);
  const requestDetail = useCallback(
    (scale: number) => {
      if (!width || !height || !optimizedImage?.width || !optimizedImage.height)
        return;
      if (original.failedUrl === originalUrl) return;
      const pixelRatio = window.devicePixelRatio;
      if (
        width * scale * pixelRatio > optimizedImage.width + 1 ||
        height * scale * pixelRatio > optimizedImage.height + 1
      )
        requestOriginal();
    },
    [
      width,
      height,
      optimizedImage?.width,
      optimizedImage?.height,
      requestOriginal,
      original.failedUrl,
      originalUrl,
    ],
  );

  useEffect(() => {
    if (enabled || ready) return;
    setOriginal((current) =>
      current.fileId === fileId && current.requested
        ? { ...current, requested: false, failedUrl: null }
        : current,
    );
  }, [enabled, ready, fileId]);

  useEffect(() => {
    if (!hasOptimizedImage || !requested || !enabled || ready) return;
    let cancelled = false;
    let decoding = false;
    let failed = false;
    const image = new Image();
    const isCurrent = () =>
      !cancelled &&
      optionsRef.current.enabled !== false &&
      optionsRef.current.fileId === fileId &&
      optionsRef.current.originalUrl === originalUrl;
    const fail = (error: unknown) => {
      if (!isCurrent() || failed) return;
      failed = true;
      setOriginal((current) =>
        current.fileId === fileId
          ? { ...current, failedUrl: originalUrl }
          : current,
      );
      optionsRef.current.onOriginalError();
      toast.error("Could not load original image", {
        description: `${
          error instanceof Error ? error.message : "Image decoding failed."
        } Showing the optimized image instead.`,
        action: {
          label: "Retry",
          onClick: () => {
            setOriginal((current) =>
              current.fileId === fileId
                ? { ...current, failedUrl: null, attempt: current.attempt + 1 }
                : current,
            );
          },
        },
      });
    };
    image.decoding = "async";
    image.onload = () => {
      if (!isCurrent() || decoding) return;
      decoding = true;
      optionsRef.current.onOriginalLoad();
      const showOriginal = () => {
        if (!isCurrent()) return;
        setOriginal((current) =>
          current.fileId === fileId
            ? { ...current, readyUrl: originalUrl, failedUrl: null }
            : current,
        );
      };
      if (typeof image.decode === "function")
        void image.decode().then(showOriginal, fail);
      else showOriginal();
    };
    image.onerror = () =>
      fail(new Error("The original image could not be loaded."));
    image.src = originalUrl;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      image.removeAttribute("src");
    };
  }, [
    fileId,
    originalUrl,
    hasOptimizedImage,
    requested,
    enabled,
    ready,
    original.attempt,
  ]);

  return {
    url: hasOptimizedImage && !ready ? optimizedImage.url : originalUrl,
    isOptimized: hasOptimizedImage && !ready,
    originalReady: hasOptimizedImage && ready,
    isOriginalLoading:
      hasOptimizedImage &&
      requested &&
      enabled &&
      !ready &&
      original.failedUrl !== originalUrl,
    requestDetail,
    requestOriginal,
  };
}
