// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useEffect, useState } from "react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ImageDetailCheckpoint } from "@/hooks/use-progressive-image-source";
import {
  useApiAccessKey,
  useApiEndpoint,
  useApiSessionKey,
  useAuthWithSessionKey,
} from "@/integrations/hydrus-api/hydrus-config-store";
import {
  HYDRUS_API_HEADER_ACCESS_KEY,
  HYDRUS_API_HEADER_SESSION_KEY,
} from "@/integrations/hydrus-api/models";
import {
  isImageProjectFile,
  isRenderableImage,
  isStaticImage,
} from "@/lib/mime-utils";
import {
  IMAGE_DETAIL_RENDER_QUALITY,
  LOSSLESS_WEBP_RENDER_QUALITY,
  getImageDetailCheckpointDimensions,
  getOptimizedRenderDimensions,
} from "@/lib/optimize-image-settings";
import {
  useInitialPreviewQuality,
  useResizeInitialImage,
} from "@/stores/file-viewer-settings-store";
import { refreshSessionKey } from "@/integrations/hydrus-api/clients/session-key-client";

// Shared probe state to avoid hundreds of HEAD requests when many images fail at once
let probePromise: Promise<boolean> | null = null;
let lastProbeTime = 0;
const PROBE_DEBOUNCE_MS = 1000;

/**
 * Check if the current session key is expired (419).
 * Debounced and shared across all callers - only one probe per second.
 */
async function probeSessionExpired(probeUrl: string): Promise<boolean> {
  const now = Date.now();

  // If we probed recently, reuse that result
  if (probePromise && now - lastProbeTime < PROBE_DEBOUNCE_MS) {
    return probePromise;
  }

  lastProbeTime = now;
  probePromise = fetch(probeUrl, { method: "HEAD" })
    .then((response) => response.status === 419)
    .catch(() => false);

  return probePromise;
}

/**
 * Hook that subscribes to auth changes.
 * Used for single file views where re-render is acceptable.
 */
const useAuthForUrl = () => {
  const useSession = useAuthWithSessionKey();
  const sessionKey = useApiSessionKey();
  const accessKey = useApiAccessKey();

  if (useSession) {
    return {
      authKey: sessionKey,
      headerName: HYDRUS_API_HEADER_SESSION_KEY,
    };
  }
  return {
    authKey: accessKey,
    headerName: HYDRUS_API_HEADER_ACCESS_KEY,
  };
};

export const useUrlWithApiKey = (url: string) => {
  const { authKey, headerName } = useAuthForUrl();
  return `${url}${url.includes("?") ? "&" : "?"}${headerName}=${authKey}`;
};

/**
 * Hook for media URLs (files, thumbnails) that handles auth and 419 recovery.
 * After success, freezes the working auth to avoid re-fetching on token refresh.
 * On error, triggers session key refresh (fire-and-forget) if 419 detected.
 */
const useMediaUrlWithRetry = (baseUrl: string) => {
  const useSessionKey = useAuthWithSessionKey();
  const storeAuth = useAuthForUrl();
  const [frozenAuth, setFrozenAuth] = useState<{
    authKey: string;
    headerName: string;
  } | null>(null);

  // Use frozen auth if we had a successful load, otherwise use current store auth
  const auth = frozenAuth ?? storeAuth;
  const url = `${baseUrl}&${auth.headerName}=${auth.authKey}`;

  // On success: freeze the working auth
  const onLoad = () => {
    setFrozenAuth((current) => current ?? storeAuth);
  };

  // On error: check if 419 (debounced probe), trigger refresh if so
  const onError = () => {
    if (useSessionKey) {
      // Debounced probe - only one HEAD request per second across all images
      probeSessionExpired(url).then((is419) => {
        if (is419) {
          // Fire-and-forget refresh - Web Locks handles deduplication
          refreshSessionKey(auth.authKey).catch(() => {});
        }
      });
    }
    setFrozenAuth(null);
  };

  return { url, onLoad, onError };
};

/**
 * Prefetch the same source used by an incoming image card.
 * No-ops for non-renderable files or when metadata is undefined.
 */
export function usePrefetchFileImage(metadata: FileMetadata | undefined): void {
  const { url } = useImagePreviewUrl(metadata?.file_id ?? 0, metadata);

  useEffect(() => {
    if (!metadata || !isRenderableImage(metadata.mime)) return;
    const img = new Image();
    img.fetchPriority = "low";
    img.src = url;
  }, [metadata, url]);
}

const getFileResourceUrl = (
  endpoint: string,
  resource: "file" | "thumbnail",
  fileId: number,
) => `${endpoint}/get_files/${resource}?file_id=${fileId}`;

export const useFullFileIdUrl = (fileId: number) => {
  const apiEndpoint = useApiEndpoint();
  return useMediaUrlWithRetry(getFileResourceUrl(apiEndpoint, "file", fileId));
};

export const useThumbnailUrl = (fileId: number) => {
  const apiEndpoint = useApiEndpoint();
  return useMediaUrlWithRetry(
    getFileResourceUrl(apiEndpoint, "thumbnail", fileId),
  );
};

export const useDownloadFileIdUrl = (fileId: number) => {
  const apiEndpoint = useApiEndpoint();
  const { authKey, headerName } = useAuthForUrl();
  return `${getFileResourceUrl(apiEndpoint, "file", fileId)}&download=true&${headerName}=${authKey}`;
};

export function useFileActionUrls() {
  const apiEndpoint = useApiEndpoint();
  const { authKey, headerName } = useAuthForUrl();
  return useCallback(
    (fileId: number) => {
      const file = getFileResourceUrl(apiEndpoint, "file", fileId);
      const thumbnail = getFileResourceUrl(apiEndpoint, "thumbnail", fileId);
      return {
        fileUrl: `${file}&${headerName}=${authKey}`,
        thumbnailUrl: `${thumbnail}&${headerName}=${authKey}`,
        downloadUrl: `${file}&download=true&${headerName}=${authKey}`,
      };
    },
    [apiEndpoint, authKey, headerName],
  );
}

/**
 * Render format enum for the /get_files/render endpoint.
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_files_render
 */
export const RenderFormat = {
  /** JPEG format - quality sets JPEG quality 0-100 */
  JPEG: 1,
  /** PNG format - quality sets compression level 0-9 */
  PNG: 2,
  /** WEBP format - quality sets WEBP quality 1-100, over 100 for lossless */
  WEBP: 33,
  /** APNG format for ugoiras - quality has no effect */
  APNG: 23,
  /** Animated WEBP format for ugoiras - quality sets WEBP quality 1-100 */
  ANIMATED_WEBP: 83,
} as const;

export type RenderFormat = (typeof RenderFormat)[keyof typeof RenderFormat];

export interface RenderFileOptions {
  /** Target render format */
  renderFormat?: RenderFormat;
  /** Quality or compression level (format-dependent) */
  renderQuality?: number;
  /** Target width (must provide both width and height) */
  width?: number;
  /** Target height (must provide both width and height) */
  height?: number;
  /** Trigger browser download dialog instead of inline display */
  download?: boolean;
}

/**
 * Hook to get a rendered image URL from Hydrus.
 * Useful for rendering PSD files, applying color profile conversion,
 * or resizing images server-side.
 *
 * @permission Requires: Search Files (3)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_files_render
 */
export const useRenderFileIdUrl = (
  fileId: number,
  options: RenderFileOptions = {},
) => {
  const apiEndpoint = useApiEndpoint();
  const { renderFormat, renderQuality, width, height, download } = options;

  // Build query params
  const params = new URLSearchParams();
  params.set("file_id", String(fileId));

  if (renderFormat !== undefined) {
    params.set("render_format", String(renderFormat));
  }
  if (renderQuality !== undefined) {
    params.set("render_quality", String(renderQuality));
  }
  if (width !== undefined && height !== undefined) {
    params.set("width", String(width));
    params.set("height", String(height));
  }
  if (download) {
    params.set("download", "true");
  }

  return useMediaUrlWithRetry(`${apiEndpoint}/get_files/render?${params}`);
};

export function useImagePreviewUrl(
  fileId: number,
  metadata:
    Pick<FileMetadata, "mime" | "width" | "height" | "num_frames"> | undefined,
) {
  const resizeInitialImage = useResizeInitialImage();
  const quality = useInitialPreviewQuality();
  const renderDimensions = getOptimizedRenderDimensions(
    metadata?.width,
    metadata?.height,
    Math.round(window.screen.width * window.devicePixelRatio),
    Math.round(window.screen.height * window.devicePixelRatio),
  );
  const projectFile = !!metadata && isImageProjectFile(metadata.mime);
  const optimize =
    resizeInitialImage &&
    !!metadata &&
    (projectFile ||
      (isStaticImage(metadata.mime) && (metadata.num_frames ?? 0) <= 1)) &&
    !!renderDimensions;
  const useRenderedImage = projectFile || optimize;
  const projectDimensions =
    projectFile && metadata.width && metadata.height
      ? { width: metadata.width, height: metadata.height }
      : undefined;
  const full = useFullFileIdUrl(fileId);
  const rendered = useRenderFileIdUrl(fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: optimize
      ? quality === 100
        ? LOSSLESS_WEBP_RENDER_QUALITY
        : quality
      : 95,
    ...(optimize ? renderDimensions : projectDimensions),
  });

  const dimensions = useRenderedImage
    ? optimize
      ? renderDimensions
      : projectDimensions
    : metadata;
  return {
    ...(useRenderedImage ? rendered : full),
    width: dimensions?.width,
    height: dimensions?.height,
    deferOriginal: optimize,
  };
}

export function useImageDetailCheckpoints(
  fileId: number,
  width: number | undefined,
  height: number | undefined,
  preview: { width?: number; height?: number } | undefined,
): Array<ImageDetailCheckpoint> {
  const media = useRenderFileIdUrl(fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: IMAGE_DETAIL_RENDER_QUALITY,
  });
  return getImageDetailCheckpointDimensions(
    width,
    height,
    preview?.width,
    preview?.height,
  ).map((dimensions) => ({
    ...media,
    ...dimensions,
    url: `${media.url}&width=${dimensions.width}&height=${dimensions.height}`,
  }));
}

/**
 * Get a static rendered file URL (non-reactive, single use).
 * Useful when you need the URL string directly without hooks.
 *
 * @permission Requires: Search Files (3)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_files_render
 */
export const getRenderFileIdUrl = (
  apiEndpoint: string,
  authKey: string,
  headerName: string,
  fileId: number,
  options: RenderFileOptions = {},
) => {
  const { renderFormat, renderQuality, width, height, download } = options;

  const params = new URLSearchParams();
  params.set("file_id", String(fileId));
  params.set(headerName, authKey);

  if (renderFormat !== undefined) {
    params.set("render_format", String(renderFormat));
  }
  if (renderQuality !== undefined) {
    params.set("render_quality", String(renderQuality));
  }
  if (width !== undefined && height !== undefined) {
    params.set("width", String(width));
    params.set("height", String(height));
  }
  if (download) {
    params.set("download", "true");
  }

  return `${apiEndpoint}/get_files/render?${params}`;
};
