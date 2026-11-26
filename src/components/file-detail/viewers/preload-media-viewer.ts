// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export const loadVideoViewer = () => import("./video-viewer");
export const loadAudioViewer = () => import("./audio-viewer");

export function preloadFileMediaViewer(mime: string) {
  if (mime.startsWith("video/")) void loadVideoViewer();
  else if (mime.startsWith("audio/")) void loadAudioViewer();
}
