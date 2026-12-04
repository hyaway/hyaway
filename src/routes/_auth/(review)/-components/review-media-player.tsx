// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef } from "react";
import { Video, VideoPlayer } from "@videojs/react/video";
import { Audio } from "@videojs/react/audio";
import { toast } from "sonner";
import { AudioPlayer } from "@/components/videojs/audio/player";
import { VideoPlayerLayout } from "@/components/file-detail/viewers/video-player-layout";
import { AudioViewerLayout } from "@/components/file-detail/viewers/audio-viewer-layout";
import { useMediaLoop } from "@/components/file-detail/viewers/use-media-loop";
import {
  useMediaAutoPlay,
  useMediaStartWithSound,
} from "@/stores/file-viewer-settings-store";
import { cn } from "@/lib/utils";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import type { ReactNode } from "react";

export function ReviewMediaPlayer({
  data,
  mediaUrl,
  loaded,
  onLoad,
  onError,
  zoomFill,
  onZoomToggle,
  isExiting = false,
  isTheater,
  onTheaterToggle,
  fullscreen,
  onFullscreenToggle,
  imageBackground,
  quickActions,
}: {
  data: FileMetadata;
  mediaUrl: string;
  loaded: boolean;
  onLoad: () => void;
  onError: () => void;
  zoomFill: boolean;
  onZoomToggle?: () => void;
  isExiting?: boolean;
  isTheater: boolean;
  onTheaterToggle?: () => void | Promise<void>;
  fullscreen?: boolean;
  onFullscreenToggle?: () => Promise<boolean>;
  imageBackground?: ImageBackground;
  quickActions?: (immersive: boolean) => ReactNode;
}) {
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();
  const { loop, toggleLoop } = useMediaLoop(data.file_id);
  const onLoopToggle = isExiting ? undefined : toggleLoop;
  const videoPlayerRef = useRef<HTMLVideoElement>(null);
  const audioPlayerRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (!mediaAutoPlay) return;
    const player = videoPlayerRef.current ?? audioPlayerRef.current;
    if (!player) return;
    if (loaded) {
      void player.play().catch((playbackError: unknown) => {
        if (
          playbackError instanceof DOMException &&
          playbackError.name === "AbortError"
        )
          return;
        toast.error("Could not start playback", {
          description:
            playbackError instanceof Error
              ? playbackError.message
              : String(playbackError),
        });
      });
    } else {
      player.pause();
    }
  }, [loaded, mediaAutoPlay]);

  if (data.mime.startsWith("video/")) {
    return (
      <VideoPlayer title={`🎞️${data.file_id}`}>
        <VideoPlayerLayout
          mime={data.mime}
          naturalWidth={data.width}
          naturalHeight={data.height}
          zoomFill={zoomFill}
          loop={loop}
          onLoopToggle={onLoopToggle}
          isTheater={isTheater}
          fullscreen={fullscreen}
          onFullscreenToggle={onFullscreenToggle}
          onZoomToggle={onZoomToggle}
          onTheaterToggle={onTheaterToggle}
          quickActions={quickActions}
          noGestures
        >
          <Video
            ref={videoPlayerRef}
            src={mediaUrl}
            playsInline
            crossOrigin="anonymous"
            preload="metadata"
            onCanPlay={onLoad}
            onError={(event) => {
              const code = event.currentTarget.error?.code;
              if (code === 2 || code === 4) onError();
            }}
            draggable={false}
            muted={!mediaStartWithSound}
            loop={loop}
            style={{
              width: zoomFill ? "100%" : data.width,
              height: zoomFill ? "100%" : data.height,
            }}
            className={cn(
              "absolute inset-0 m-auto",
              zoomFill
                ? "h-full! w-full! object-contain"
                : "max-h-full! max-w-full! object-contain",
            )}
          />
        </VideoPlayerLayout>
      </VideoPlayer>
    );
  }

  return (
    <AudioPlayer title={`🎵${data.file_id}`}>
      <AudioViewerLayout
        fileId={data.file_id}
        blurhash={data.blurhash ?? undefined}
        controlsVisible={loaded}
        imageBackground={imageBackground}
        isTheater={isTheater}
        loop={loop}
        onLoopToggle={onLoopToggle}
        onTheaterToggle={onTheaterToggle}
        quickActions={quickActions}
      >
        <Audio
          ref={audioPlayerRef}
          src={mediaUrl}
          crossOrigin="anonymous"
          preload="metadata"
          onCanPlay={onLoad}
          onError={(event) => {
            const code = event.currentTarget.error?.code;
            if (code === 2 || code === 4) onError();
          }}
          draggable={false}
          muted={!mediaStartWithSound}
          loop={loop}
        />
      </AudioViewerLayout>
    </AudioPlayer>
  );
}
