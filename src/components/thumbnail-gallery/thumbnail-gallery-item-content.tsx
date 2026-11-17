// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { ThumbnailGalleryItemFooter } from "./thumbnail-gallery-item-footer";
import { ThumbnailRatingsOverlay } from "./thumbnail-ratings-overlay";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { GalleryImageLoadMode } from "@/stores/gallery-settings-store";
import { ThumbnailImage } from "@/components/thumbnail/thumbnail-image";
import { BlurhashCanvas } from "@/components/blurhash-canvas";
import { getAverageColorFromBlurhash } from "@/lib/color-utils";
import { isStaticImage } from "@/lib/mime-utils";
import { cn } from "@/lib/utils";

interface ThumbnailGalleryItemContentProps {
  item: FileMetadata;
  imageLoadMode?: GalleryImageLoadMode;
  renderQuality?: number;
  optimizeSizeThresholdMB?: number;
  showFooter?: boolean;
  reserveActionIcon?: boolean;
  footerSizing?: "responsive" | "fixed";
  actionsFooterHeight?: number;
  /** Image loading strategy passed to thumbnail. Defaults to "lazy". */
  imageLoading?: "lazy" | "eager";
}

export function ThumbnailGalleryItemContent({
  item,
  imageLoadMode = "thumbnail",
  renderQuality,
  optimizeSizeThresholdMB,
  showFooter = true,
  reserveActionIcon = false,
  footerSizing,
  actionsFooterHeight = 0,
  imageLoading,
}: ThumbnailGalleryItemContentProps) {
  const isPermanentlyDeleted = item.is_deleted && !item.is_trashed;
  const shouldUseFullDimensions =
    imageLoadMode !== "thumbnail" && isStaticImage(item.mime);
  const averageColor = getAverageColorFromBlurhash(item.blurhash ?? undefined);

  return (
    <div
      className={cn(
        "text-muted-foreground @container relative flex h-full w-full flex-col overflow-hidden rounded-sm shadow-sm",
        averageColor ? `bg-(--average-color)/50` : "bg-muted",
        "pointer-events-none",
      )}
      style={
        averageColor
          ? {
              "--average-color": averageColor,
            }
          : undefined
      }
    >
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {isPermanentlyDeleted && item.blurhash ? (
          <BlurhashCanvas
            blurhash={item.blurhash}
            width={32}
            height={32}
            className="h-full w-full"
            aria-label={`Blurhash for file ${item.file_id}`}
          />
        ) : (
          <ThumbnailImage
            fileId={item.file_id}
            width={shouldUseFullDimensions ? item.width : item.thumbnail_width}
            height={
              shouldUseFullDimensions ? item.height : item.thumbnail_height
            }
            mime={item.mime}
            size={item.size}
            numFrames={item.num_frames}
            source={shouldUseFullDimensions ? imageLoadMode : "thumbnail"}
            renderQuality={renderQuality}
            optimizeSizeThresholdMB={optimizeSizeThresholdMB}
            loading={imageLoading}
          />
        )}
        <ThumbnailRatingsOverlay item={item} />
      </div>
      {actionsFooterHeight > 0 && (
        <div className="shrink-0" style={{ height: actionsFooterHeight }} />
      )}
      {showFooter && (
        <ThumbnailGalleryItemFooter
          item={item}
          reserveActionIcon={reserveActionIcon}
          sizing={footerSizing}
        />
      )}
    </div>
  );
}
