// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Suspense, lazy } from "react";
import {
  RenderFormat,
  useFullFileIdUrl,
  useImageDetailCheckpoints,
  useImagePreviewUrl,
  useRenderFileIdUrl,
} from "@/hooks/use-url-with-api-key";
import { isImageProjectFile } from "@/lib/mime-utils";
import { DeletedFileViewer } from "./viewers/deleted-file-viewer";
import { ImageViewer } from "./viewers/image-viewer";
import { UnsupportedFileViewer } from "./viewers/unsupported-file-viewer";
import { MediaSwipeBoundary } from "./viewers/media-swipe-card";
import {
  loadAudioViewer,
  loadVideoViewer,
} from "./viewers/preload-media-viewer";
import { FileViewerSkeleton } from "./file-viewer-skeleton";
import { RatingsOverlay } from "./ratings-overlay";
import { FileStateOverlay } from "./file-state-overlay";
import {
  FileDetailActionsProvider,
  FileDetailQuickActions,
} from "./file-detail-quick-actions";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ImageSwipeNavigation } from "./viewers/use-image-swipe";

const VideoViewer = lazy(() =>
  loadVideoViewer().then((module) => ({
    default: module.VideoViewer,
  })),
);
const AudioViewer = lazy(() =>
  loadAudioViewer().then((module) => ({
    default: module.AudioViewer,
  })),
);

export function FileViewer({
  data,
  imageNavigation,
}: {
  data: FileMetadata;
  imageNavigation?: ImageSwipeNavigation;
}) {
  // Check if this is an image project file (PSD, Krita) that needs rendering
  const projectFile = isImageProjectFile(data.mime);

  // Full file URL for regular files
  const fullUrl = useFullFileIdUrl(data.file_id);

  // Render URL for image project files - use full metadata dimensions
  const renderUrl = useRenderFileIdUrl(data.file_id, {
    renderFormat: RenderFormat.WEBP,
    renderQuality: 95,
    // Use metadata dimensions for full-size render
    width: data.width,
    height: data.height,
  });

  // Use render URL for project files, full URL otherwise
  const { url: fileUrl, onLoad, onError } = projectFile ? renderUrl : fullUrl;
  const preview = useImagePreviewUrl(data.file_id, data);
  const optimizedImage = preview.deferOriginal ? preview : undefined;
  const checkpoints = useImageDetailCheckpoints(
    data.file_id,
    data.width,
    data.height,
    optimizedImage,
  );

  const isDeleted = !!(data.is_deleted && !data.is_trashed);
  const overlays = (
    <>
      <FileStateOverlay data={data} />
      <div className="pointer-events-none absolute top-2 right-2 z-20 sm:top-3 sm:right-3">
        <RatingsOverlay item={data} size="lg" />
      </div>
    </>
  );

  // Determine file type from MIME
  // Image project files (PSD, Krita) should be treated as images
  const isImage = !isDeleted && (data.mime.startsWith("image/") || projectFile);
  const isVideo = !isDeleted && data.mime.startsWith("video/");
  const isAudio = !isDeleted && data.mime.startsWith("audio/");

  const content = isDeleted ? (
    <DeletedFileViewer data={data}>{overlays}</DeletedFileViewer>
  ) : isImage ? (
    <ImageViewer
      fileUrl={fileUrl}
      fileId={data.file_id}
      width={data.width}
      height={data.height}
      optimizedImage={optimizedImage}
      checkpoints={checkpoints}
      blurhash={data.blurhash ?? undefined}
      onLoad={onLoad}
      onError={onError}
      navigation={imageNavigation}
      quickActions={(mode) => (
        <FileDetailQuickActions
          key={data.file_id}
          data={data}
          tagsPresentation={mode === "inline" ? "sidebar" : "mobile-sidebar"}
        />
      )}
    >
      {overlays}
    </ImageViewer>
  ) : isVideo ? (
    <VideoViewer
      fileUrl={fileUrl}
      fileId={data.file_id}
      mime={data.mime}
      width={data.width}
      height={data.height}
      blurhash={data.blurhash}
      onLoad={onLoad}
      onError={onError}
      quickActions={(immersive) => (
        <FileDetailQuickActions
          data={data}
          variant="player"
          tagsPresentation={immersive ? "mobile-sidebar" : "sidebar"}
        />
      )}
    >
      {overlays}
    </VideoViewer>
  ) : isAudio ? (
    <AudioViewer
      fileUrl={fileUrl}
      fileId={data.file_id}
      mime={data.mime}
      blurhash={data.blurhash ?? undefined}
      onLoad={onLoad}
      onError={onError}
      quickActions={(immersive) => (
        <FileDetailQuickActions
          data={data}
          variant="player"
          tagsPresentation={immersive ? "mobile-sidebar" : "sidebar"}
        />
      )}
    >
      {overlays}
    </AudioViewer>
  ) : (
    <div className="relative">
      <UnsupportedFileViewer fileUrl={fileUrl} mime={data.mime} />
      {overlays}
    </div>
  );

  return (
    <MediaSwipeBoundary
      fileId={data.file_id}
      fileUrl={fileUrl}
      navigation={imageNavigation}
      initialPreview={
        !isDeleted && optimizedImage
          ? { fileId: data.file_id, metadata: data }
          : undefined
      }
    >
      {isImage || isVideo || isAudio ? (
        <FileDetailActionsProvider>
          {isVideo || isAudio ? (
            <Suspense
              fallback={
                <FileViewerSkeleton hasNavigation={!!imageNavigation} />
              }
            >
              {content}
            </Suspense>
          ) : (
            content
          )}
        </FileDetailActionsProvider>
      ) : (
        content
      )}
    </MediaSwipeBoundary>
  );
}
