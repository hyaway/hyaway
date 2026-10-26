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
  useLayoutEffect(() => {
    optionsRef.current = options;
    sourcesRef.current = sources;
    requestTokenRef.current = requestToken;
  });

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
  const requestOriginal = useCallback(
    () => requestCheckpoint("original", true),
    [requestCheckpoint],
  );
  const requestDetail = useCallback(
    (scale: number, upgradePreview = false) => {
      const current = optionsRef.current;
      const preview = current.optimizedImage;
      if (
        !current.width ||
        !current.height ||
        !preview?.width ||
        !preview.height
      )
        return;
      const wantedWidth = current.width * scale * window.devicePixelRatio;
      const wantedHeight = current.height * scale * window.devicePixelRatio;
      if (
        !upgradePreview &&
        wantedWidth <= preview.width + 1 &&
        wantedHeight <= preview.height + 1
      )
        return;
      const source =
        sourcesRef.current.find(
          (candidate) =>
            candidate.width &&
            candidate.height &&
            wantedWidth <= candidate.width + 1 &&
            wantedHeight <= candidate.height + 1,
        ) ?? sourcesRef.current[sourcesRef.current.length - 1];
      requestCheckpoint(source.key, false);
    },
    [requestCheckpoint],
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
            onClick: () =>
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
              ),
          },
        },
      );
    };
    image.decoding = "async";
    image.onload = () => {
      if (!isCurrent() || decoding) return;
      decoding = true;
      sourcesRef.current.find((source) => source.key === key)?.onLoad();
      const showImage = () => {
        if (!isCurrent()) return;
        setRequest((current) =>
          current.fileId === fileId && current.requestedKey === key
            ? { ...current, readyKey: key, readyUrl: url, failedUrl: null }
            : current,
        );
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
    requestOriginal,
  };
}
