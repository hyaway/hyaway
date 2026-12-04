// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";

export type ImageBackground = "solid" | "checkerboard" | "average";

export const DEFAULT_INITIAL_PREVIEW_QUALITY = 95;
export const MIN_INITIAL_PREVIEW_QUALITY = 40;
export const MAX_INITIAL_PREVIEW_QUALITY = 100;

type FileViewerSettingsState = {
  // Image settings
  startExpanded: boolean;
  imageBackground: ImageBackground;
  fillCanvasBackground: boolean;
  resizeInitialImage: boolean;
  initialPreviewQuality: number;
  // Video settings
  videoStartExpanded: boolean;
  // Media settings (video/audio)
  mediaAutoPlay: boolean;
  mediaStartWithSound: boolean;
  mediaStartLooped: boolean;
  // Details settings
  notesOpenExpanded: boolean;
  actions: {
    setStartExpanded: (expanded: boolean) => void;
    setImageBackground: (bg: ImageBackground) => void;
    setFillCanvasBackground: (fill: boolean) => void;
    setResizeInitialImage: (enabled: boolean) => void;
    setInitialPreviewQuality: (quality: number) => void;
    setVideoStartExpanded: (expanded: boolean) => void;
    setMediaAutoPlay: (autoplay: boolean) => void;
    setMediaStartWithSound: (withSound: boolean) => void;
    setMediaStartLooped: (loop: boolean) => void;
    setNotesOpenExpanded: (expanded: boolean) => void;
    reset: () => void;
  };
};

const useFileViewerSettingsStore = create<FileViewerSettingsState>()(
  persist(
    (set, _get, store) => ({
      // Image settings
      startExpanded: false,
      imageBackground: "average",
      fillCanvasBackground: true,
      resizeInitialImage: true,
      initialPreviewQuality: DEFAULT_INITIAL_PREVIEW_QUALITY,
      // Video settings
      videoStartExpanded: false,
      // Media settings (video/audio)
      mediaAutoPlay: true,
      mediaStartWithSound: false,
      mediaStartLooped: true,
      // Details settings
      notesOpenExpanded: false,
      actions: {
        setStartExpanded: (startExpanded: boolean) => set({ startExpanded }),
        setImageBackground: (imageBackground: ImageBackground) =>
          set({ imageBackground }),
        setFillCanvasBackground: (fillCanvasBackground: boolean) =>
          set({ fillCanvasBackground }),
        setResizeInitialImage: (resizeInitialImage: boolean) =>
          set({ resizeInitialImage }),
        setInitialPreviewQuality: (initialPreviewQuality: number) =>
          set({
            initialPreviewQuality: Math.min(
              MAX_INITIAL_PREVIEW_QUALITY,
              Math.max(MIN_INITIAL_PREVIEW_QUALITY, initialPreviewQuality),
            ),
          }),
        setVideoStartExpanded: (videoStartExpanded: boolean) =>
          set({ videoStartExpanded }),
        setMediaAutoPlay: (mediaAutoPlay: boolean) => set({ mediaAutoPlay }),
        setMediaStartWithSound: (mediaStartWithSound: boolean) =>
          set({ mediaStartWithSound }),
        setMediaStartLooped: (mediaStartLooped: boolean) =>
          set({ mediaStartLooped }),
        setNotesOpenExpanded: (notesOpenExpanded: boolean) =>
          set({ notesOpenExpanded }),
        reset: () => set(store.getInitialState()),
      },
    }),
    {
      name: "hyaway-file-viewer-settings",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ actions, ...rest }) => rest,
    },
  ),
);

export const useFileViewerStartExpanded = () =>
  useFileViewerSettingsStore((state) => state.startExpanded);

export const useImageBackground = () =>
  useFileViewerSettingsStore((state) => state.imageBackground);

export const useFillCanvasBackground = () =>
  useFileViewerSettingsStore((state) => state.fillCanvasBackground);

export const useResizeInitialImage = () =>
  useFileViewerSettingsStore((state) => state.resizeInitialImage);

export const useInitialPreviewQuality = () =>
  useFileViewerSettingsStore((state) => state.initialPreviewQuality);

export const useVideoStartExpanded = () =>
  useFileViewerSettingsStore((state) => state.videoStartExpanded);

export const useMediaAutoPlay = () =>
  useFileViewerSettingsStore((state) => state.mediaAutoPlay);

export const useMediaStartWithSound = () =>
  useFileViewerSettingsStore((state) => state.mediaStartWithSound);

export const useMediaStartLooped = () =>
  useFileViewerSettingsStore((state) => state.mediaStartLooped);

export const useNotesOpenExpanded = () =>
  useFileViewerSettingsStore((state) => state.notesOpenExpanded);

export const useFileViewerSettingsActions = () =>
  useFileViewerSettingsStore((state) => state.actions);

// Sync settings across tabs
setupCrossTabSync(useFileViewerSettingsStore);
