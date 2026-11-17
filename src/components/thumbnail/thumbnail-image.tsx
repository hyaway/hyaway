// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState } from "react";

import {
  RenderFormat,
  useFullFileIdUrl,
  useRenderFileIdUrl,
  useThumbnailUrl,
} from "@/hooks/use-url-with-api-key";
import { isStaticImage } from "@/lib/mime-utils";
import {
  MB_IN_BYTES,
  getOptimizedRenderDimensions,
  normalizeOptimizeSizeThresholdMB,
  shouldOptimizeImage,
} from "@/lib/optimize-image-settings";
import { cn } from "@/lib/utils";

type ThumbnailImageSource = "thumbnail" | "original" | "optimized";

export interface ThumbnailImageProps extends React.HTMLAttributes<HTMLImageElement> {
  fileId: number;
  width?: number;
  height?: number;
  mime?: string;
  size?: number | null;
  numFrames?: number | null;
  source?: ThumbnailImageSource;
  renderQuality?: number;
  optimizeSizeThresholdMB?: number;
  /** Image loading strategy. Defaults to "lazy". */
  loading?: "lazy" | "eager";
}

export function ThumbnailImage({
  fileId,
  className,
  width,
  height,
  mime,
  size,
  numFrames,
  source = "thumbnail",
  renderQuality = 90,
  optimizeSizeThresholdMB = 1,
  loading = "lazy",
}: ThumbnailImageProps) {
  const normalizedOptimizeSizeThresholdMB = normalizeOptimizeSizeThresholdMB(
    optimizeSizeThresholdMB,
  );
  const staticImage = !!mime && isStaticImage(mime);
  const imageSourceCandidate = resolveThumbnailImageSourceCandidate({
    source,
    staticImage,
    numFrames,
    size,
    width,
    height,
    optimizeSizeThresholdMB: normalizedOptimizeSizeThresholdMB,
  });

  if (imageSourceCandidate === "optimized") {
    return (
      <OptimizedImage
        fileId={fileId}
        className={className}
        width={width}
        height={height}
        renderQuality={renderQuality}
        loading={loading}
      />
    );
  }

  if (imageSourceCandidate === "original") {
    return (
      <OriginalImage
        fileId={fileId}
        className={className}
        width={width}
        height={height}
        loading={loading}
      />
    );
  }

  return (
    <ThumbnailUrlImage
      fileId={fileId}
      className={className}
      width={width}
      height={height}
      loading={loading}
    />
  );
}

interface ResolveThumbnailImageSourceCandidateOptions {
  source: ThumbnailImageSource;
  staticImage: boolean;
  numFrames?: number | null;
  size?: number | null;
  width?: number;
  height?: number;
  optimizeSizeThresholdMB: number;
}

function resolveThumbnailImageSourceCandidate({
  source,
  staticImage,
  numFrames,
  size,
  width,
  height,
  optimizeSizeThresholdMB,
}: ResolveThumbnailImageSourceCandidateOptions): ThumbnailImageSource {
  if (!staticImage) return "thumbnail";
  if (source === "thumbnail") return "thumbnail";
  if (source === "original") return "original";

  const sizeThresholdBytes = optimizeSizeThresholdMB * MB_IN_BYTES;
  const isAnimated = (numFrames ?? 0) > 1;
  if (isAnimated)
    return size != null && size <= sizeThresholdBytes
      ? "original"
      : "thumbnail";
  if (shouldOptimizeImage(size, width, height, optimizeSizeThresholdMB))
    return "optimized";
  return size == null ? "thumbnail" : "original";
}

interface SourceImageProps {
  fileId: number;
  className?: string;
  width?: number;
  height?: number;
  loading: "lazy" | "eager";
}

function ThumbnailUrlImage(props: SourceImageProps) {
  const media = useThumbnailUrl(props.fileId);

  return (
    <ThumbnailImageElement {...props} media={media} sourceType="thumbnail" />
  );
}

function OriginalImage(props: SourceImageProps) {
  const media = useFullFileIdUrl(props.fileId);

  return <ThumbnailImageElement {...props} media={media} sourceType="image" />;
}

interface OptimizedImageProps extends SourceImageProps {
  renderQuality: number;
}

function OptimizedImage({ renderQuality, ...props }: OptimizedImageProps) {
  const renderDimensions = getOptimizedRenderDimensions(
    props.width,
    props.height,
    Math.round(window.screen.width * window.devicePixelRatio),
    Math.round(window.screen.height * window.devicePixelRatio),
  );

  if (!renderDimensions) {
    return <ThumbnailUrlImage {...props} />;
  }

  return (
    <OptimizedRenderImage
      {...props}
      renderWidth={renderDimensions.width}
      renderHeight={renderDimensions.height}
      renderQuality={renderQuality}
    />
  );
}

interface OptimizedRenderImageProps extends SourceImageProps {
  renderWidth: number;
  renderHeight: number;
  renderQuality: number;
}

function OptimizedRenderImage({
  renderWidth,
  renderHeight,
  renderQuality,
  ...props
}: OptimizedRenderImageProps) {
  const media = useRenderFileIdUrl(props.fileId, {
    renderFormat: RenderFormat.WEBP,
    renderQuality,
    width: renderWidth,
    height: renderHeight,
  });

  return <ThumbnailImageElement {...props} media={media} sourceType="image" />;
}

interface ThumbnailImageElementProps extends SourceImageProps {
  media: ReturnType<typeof useThumbnailUrl>;
  sourceType: "thumbnail" | "image";
}

function ThumbnailImageElement({
  media,
  sourceType,
  fileId,
  className,
  width,
  height,
  loading,
}: ThumbnailImageElementProps) {
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const { url, onLoad, onError } = media;
  const loaded = loadedUrl === url;

  const handleLoad = () => {
    setLoadedUrl(url);
    onLoad();
  };

  return (
    <img
      src={url}
      alt={`${sourceType === "image" ? "Image" : "Thumbnail"} for file ID ${fileId}`}
      className={cn(
        "h-full w-full starting:scale-98 starting:opacity-0",
        sourceType === "image" ? "object-contain" : "object-cover",
        "transition-[opacity,scale] duration-(--gallery-entry-duration)",
        // Before load: always use average color from parent's --average-color CSS variable
        !loaded && "bg-(--average-color,var(--muted))/50",
        // After load: apply background based on setting
        loaded && [
          "group-data-[image-bg=checkerboard]/gallery:bg-(image:--checkerboard-bg) group-data-[image-bg=checkerboard]/gallery:bg-size-[20px_20px]",
          "group-data-[image-bg=solid]/gallery:bg-muted",
          "group-data-[image-bg=average]/gallery:bg-(--average-color,var(--muted))",
        ],
        className,
      )}
      loading={loading}
      decoding="async"
      onLoad={handleLoad}
      onError={onError}
      width={width}
      height={height}
    />
  );
}
