// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";

export function useVideoFirstFrame(
  video: HTMLVideoElement | null,
  source: string,
) {
  const [presented, setPresented] = useState<{
    video: HTMLVideoElement;
    source: string;
  } | null>(null);

  useEffect(() => {
    if (!video) return;
    const expectedSource = new URL(source, video.ownerDocument.baseURI).href;
    let active = true;
    let videoFrame: number | undefined;
    let paintFrame: number | undefined;
    let firstFramePresented = false;
    const supportsVideoFrames =
      typeof video.requestVideoFrameCallback === "function";

    const cancelPending = () => {
      if (
        videoFrame !== undefined &&
        typeof video.cancelVideoFrameCallback === "function"
      ) {
        video.cancelVideoFrameCallback(videoFrame);
      }
      if (paintFrame !== undefined) cancelAnimationFrame(paintFrame);
      videoFrame = undefined;
      paintFrame = undefined;
    };
    const hasCurrentFrame = () =>
      video.currentSrc === expectedSource &&
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      !video.seeking;
    const markPresented = () => {
      if (!active || !hasCurrentFrame()) return;
      firstFramePresented = true;
      cancelPending();
      setPresented({ video, source });
    };
    const watchFrame = () => {
      if (firstFramePresented) return;
      cancelPending();
      if (!hasCurrentFrame()) return;
      if (supportsVideoFrames) {
        videoFrame = video.requestVideoFrameCallback(() => {
          videoFrame = undefined;
          markPresented();
        });
      }
      // Paused videos may have already presented their only frame before we subscribed.
      if (!supportsVideoFrames || video.paused) {
        paintFrame = requestAnimationFrame(() => {
          paintFrame = requestAnimationFrame(() => {
            paintFrame = undefined;
            if (!supportsVideoFrames || video.paused) markPresented();
          });
        });
      }
    };
    const reset = () => {
      cancelPending();
      firstFramePresented = false;
      setPresented(null);
    };
    video.addEventListener("loadeddata", watchFrame);
    video.addEventListener("playing", watchFrame);
    video.addEventListener("seeked", watchFrame);
    video.addEventListener("loadstart", reset);
    video.addEventListener("emptied", reset);
    video.addEventListener("error", reset);
    watchFrame();
    return () => {
      active = false;
      cancelPending();
      video.removeEventListener("loadeddata", watchFrame);
      video.removeEventListener("playing", watchFrame);
      video.removeEventListener("seeked", watchFrame);
      video.removeEventListener("loadstart", reset);
      video.removeEventListener("emptied", reset);
      video.removeEventListener("error", reset);
    };
  }, [source, video]);

  return presented?.source === source && presented.video === video;
}
