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

export const IMAGE_DETAIL_ZOOM_SETTLE_MS = 150;

export interface OptimizedViewerImage {
  url: string;
  width?: number;
  height?: number;
  onLoad: () => void;
  onError: () => void;
}

export interface ImageDetailCheckpoint extends OptimizedViewerImage {
  key: string;
  width: number;
  height: number;
}

interface ProgressiveImageOptions {
  fileId: number;
  originalUrl: string;
  width?: number;
  height?: number;
  optimizedImage?: OptimizedViewerImage;
  /** Increasing resolutions, with stable keys other than the reserved "original". */
  checkpoints?: ReadonlyArray<ImageDetailCheckpoint>;
  enabled?: boolean;
  onOriginalLoad: () => void;
  onOriginalError: () => void;
}

interface ImageRequest {
  fileId: number;
  requestedKey: string | null;
  readyKey: string | null;
  readyUrl: string | null;
  failedUrl: string | null;
  attempt: number;
}

function initialRequest(fileId: number): ImageRequest {
  return {
    fileId,
    requestedKey: null,
    readyKey: null,
    readyUrl: null,
    failedUrl: null,
    attempt: 0,
  };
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
  const hasOptimizedImage =
    !!optimizedImage &&
    optimizedImage.url !== originalUrl &&
    !!width &&
    !!height &&
    !!optimizedImage.width &&
    !!optimizedImage.height;
  const sources = [
    ...(options.checkpoints ?? []),
    {
      key: "original",
      url: originalUrl,
      width,
      height,
      onLoad: options.onOriginalLoad,
      onError: options.onOriginalError,
    },
  ];
  const optionsRef = useRef(options);
  const sourcesRef = useRef(sources);
  const [request, setRequest] = useState(() => initialRequest(fileId));
  if (request.fileId !== fileId) setRequest(initialRequest(fileId));
  const target = sources.find((source) => source.key === request.requestedKey);
  const readySource = sources.find(
    (source) =>
      request.fileId === fileId &&
      source.key === request.readyKey &&
      source.url === request.readyUrl,
  );
  const ready = !!target && target === readySource;
  const targetKey = target?.key;
  const targetUrl = target?.url;
  const requestToken = `${fileId}:${target?.key}:${target?.url}:${request.attempt}`;
  const requestTokenRef = useRef(requestToken);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queuedDetailRef = useRef<{
    scale: number;
    upgradePreview: boolean;
  } | null>(null);
  const lastScheduledDetailRef = useRef<{
    scale: number;
    upgradePreview: boolean;
  } | null>(null);
  const deferredReadyRef = useRef<{
    key: string;
    token: string;
    commit: () => void;
  } | null>(null);
  useLayoutEffect(() => {
    optionsRef.current = options;
    sourcesRef.current = sources;
    requestTokenRef.current = requestToken;
  });
  const clearScheduledDetail = useCallback(() => {
    if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = null;
    queuedDetailRef.current = null;
    const deferred = deferredReadyRef.current;
    deferredReadyRef.current = null;
    return deferred;
  }, []);

  const requestCheckpoint = useCallback(
    (key: string, retry: boolean) => {
      if (!hasOptimizedImage || optionsRef.current.enabled === false) return;
      setRequest((current) => {
        if (current.fileId !== fileId) return current;
        const available = sourcesRef.current;
        const index = Math.max(
          available.findIndex((source) => source.key === key),
          available.findIndex((source) => source.key === current.requestedKey),
          available.findIndex((source) => source.key === current.readyKey),
        );
        if (index < 0) return current;
        const next = available[index];
        if (current.failedUrl === next.url && !retry) return current;
        if (current.requestedKey === next.key && current.failedUrl !== next.url)
          return current;
        return {
          ...current,
          requestedKey: next.key,
          failedUrl: null,
          attempt: current.attempt + 1,
        };
      });
    },
    [fileId, hasOptimizedImage],
  );
  const getDetailKey = useCallback((scale: number, upgradePreview = false) => {
    const current = optionsRef.current;
    const preview = current.optimizedImage;
    if (!current.width || !current.height || !preview?.width || !preview.height)
      return null;
    const wantedWidth = current.width * scale * window.devicePixelRatio;
    const wantedHeight = current.height * scale * window.devicePixelRatio;
    if (
      !upgradePreview &&
      wantedWidth <= preview.width + 1 &&
      wantedHeight <= preview.height + 1
    )
      return null;
    const source =
      sourcesRef.current.find(
        (candidate) =>
          candidate.width &&
          candidate.height &&
          wantedWidth <= candidate.width + 1 &&
          wantedHeight <= candidate.height + 1,
      ) ?? sourcesRef.current[sourcesRef.current.length - 1];
    return source.key;
  }, []);
  const applyCheckpoint = useCallback(
    (key: string | null, retry: boolean) => {
      if (
        optionsRef.current.fileId !== fileId ||
        optionsRef.current.enabled === false
      )
        return;
      const deferred = clearScheduledDetail();
      const available = sourcesRef.current;
      if (
        deferred &&
        (key === null ||
          available.findIndex((source) => source.key === deferred.key) >=
            available.findIndex((source) => source.key === key))
      )
        deferred.commit();
      if (key !== null) requestCheckpoint(key, retry);
    },
    [fileId, clearScheduledDetail, requestCheckpoint],
  );
  const requestOriginal = useCallback(() => {
    lastScheduledDetailRef.current = null;
    applyCheckpoint("original", true);
  }, [applyCheckpoint]);
  const requestDetail = useCallback(
    (scale: number, upgradePreview = false) => {
      lastScheduledDetailRef.current = null;
      applyCheckpoint(getDetailKey(scale, upgradePreview), false);
    },
    [applyCheckpoint, getDetailKey],
  );
  const scheduleDetail = useCallback(
    (scale: number, upgradePreview = false) => {
      if (
        !hasOptimizedImage ||
        optionsRef.current.fileId !== fileId ||
        optionsRef.current.enabled === false
      )
        return;
      const previous = lastScheduledDetailRef.current;
      if (
        previous?.scale === scale &&
        previous.upgradePreview === upgradePreview
      )
        return;
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      lastScheduledDetailRef.current = { scale, upgradePreview };
      queuedDetailRef.current = { scale, upgradePreview };
      settleTimerRef.current = setTimeout(() => {
        const queued = queuedDetailRef.current;
        if (queued)
          applyCheckpoint(
            getDetailKey(queued.scale, queued.upgradePreview),
            false,
          );
      }, IMAGE_DETAIL_ZOOM_SETTLE_MS);
    },
    [fileId, hasOptimizedImage, applyCheckpoint, getDetailKey],
  );
  const cancelScheduledDetail = useCallback(() => {
    lastScheduledDetailRef.current = null;
    applyCheckpoint(null, false);
  }, [applyCheckpoint]);

  useEffect(
    () => () => {
      lastScheduledDetailRef.current = null;
      clearScheduledDetail();
    },
    [fileId, enabled, clearScheduledDetail],
  );

  useEffect(() => {
    if (enabled) return;
    setRequest((current) =>
      current.fileId === fileId && current.requestedKey
        ? { ...current, requestedKey: null, failedUrl: null }
        : current,
    );
  }, [enabled, fileId]);

  useEffect(() => {
    if (!hasOptimizedImage || !targetKey || !targetUrl || !enabled || ready)
      return;
    const key = targetKey;
    const url = targetUrl;
    let cancelled = false;
    let decoding = false;
    let failed = false;
    const image = new Image();
    const isCurrent = () =>
      !cancelled &&
      optionsRef.current.enabled !== false &&
      requestTokenRef.current === requestToken;
    const fail = (error: unknown) => {
      if (!isCurrent() || failed) return;
      failed = true;
      setRequest((current) =>
        current.fileId === fileId && current.requestedKey === key
          ? { ...current, failedUrl: url }
          : current,
      );
      sourcesRef.current.find((source) => source.key === key)?.onError();
      toast.error(
        key === "original"
          ? "Could not load original image"
          : "Could not load image detail",
        {
          description: `${
            error instanceof Error ? error.message : "Image decoding failed."
          } Keeping the current image.`,
          action: {
            label: "Retry",
            onClick: () => {
              if (requestTokenRef.current !== requestToken) return;
              lastScheduledDetailRef.current = null;
              clearScheduledDetail();
              setRequest((current) =>
                current.fileId === fileId &&
                current.requestedKey === key &&
                current.failedUrl === url
                  ? {
                      ...current,
                      failedUrl: null,
                      attempt: current.attempt + 1,
                    }
                  : current,
              );
            },
          },
        },
      );
    };
    image.fetchPriority = "high";
    image.decoding = "async";
    image.onload = () => {
      if (!isCurrent() || decoding) return;
      decoding = true;
      sourcesRef.current.find((source) => source.key === key)?.onLoad();
      const commit = () => {
        if (!isCurrent()) return;
        setRequest((current) =>
          current.fileId === fileId && current.requestedKey === key
            ? { ...current, readyKey: key, readyUrl: url, failedUrl: null }
            : current,
        );
      };
      const showImage = () => {
        if (!isCurrent()) return;
        if (settleTimerRef.current !== null) {
          deferredReadyRef.current = { key, token: requestToken, commit };
        } else commit();
      };
      if (typeof image.decode === "function")
        void image.decode().then(showImage, fail);
      else showImage();
    };
    image.onerror = () => fail(new Error("The image could not be loaded."));
    image.src = url;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      image.removeAttribute("src");
      if (deferredReadyRef.current?.token === requestToken)
        deferredReadyRef.current = null;
    };
  }, [
    fileId,
    targetKey,
    targetUrl,
    hasOptimizedImage,
    enabled,
    ready,
    request.attempt,
    requestToken,
    clearScheduledDetail,
  ]);

  const selected = hasOptimizedImage
    ? (readySource ?? optimizedImage)
    : sources[sources.length - 1];
  return {
    url: selected.url,
    onLoad: selected.onLoad,
    onError: selected.onError,
    isOptimized: hasOptimizedImage && readySource?.key !== "original",
    originalReady: hasOptimizedImage && readySource?.key === "original",
    decodedReady: hasOptimizedImage && !!readySource,
    isDetailLoading:
      hasOptimizedImage &&
      !!target &&
      enabled &&
      !ready &&
      request.failedUrl !== target.url,
    requestDetail,
    scheduleDetail,
    cancelScheduledDetail,
    requestOriginal,
  };
}
