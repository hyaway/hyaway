// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ImageBackground } from "./file-viewer-settings-store";
import { setupCrossTabSync } from "@/lib/cross-tab-sync";
import {
  MAX_OPTIMIZE_SIZE_THRESHOLD_MB,
  MIN_OPTIMIZE_SIZE_THRESHOLD_MB,
  normalizeOptimizeSizeThresholdMB,
} from "@/lib/optimize-image-settings";

export const MAX_GALLERY_LANES = 30;
export const MIN_GALLERY_LANES = 1;
export const DEFAULT_GALLERY_HORIZONTAL_GAP = 8;
export const DEFAULT_GALLERY_VERTICAL_GAP = 8;
export const MAX_GALLERY_GAP = 32;
export const DEFAULT_THUMBNAIL_SIZE = 200;
export const MIN_GALLERY_BASE_WIDTH = 100;
export const MAX_GALLERY_BASE_WIDTH = 500;
export const DEFAULT_GALLERY_REFLOW_DURATION = 350;
export const MAX_GALLERY_REFLOW_DURATION = 1000;
export const DEFAULT_GALLERY_ENTRY_DURATION = 350;
export const MAX_GALLERY_ENTRY_DURATION = 1000;
export const DEFAULT_GALLERY_HOVER_ZOOM_DURATION = 150;
export const MAX_GALLERY_HOVER_SCALE_DURATION = 1000;
export const DEFAULT_GALLERY_RENDER_QUALITY = 90;
export const MIN_GALLERY_RENDER_QUALITY = 40;
export const MAX_GALLERY_RENDER_QUALITY = 100;
export const DEFAULT_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB = 1;
export const MIN_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB =
  MIN_OPTIMIZE_SIZE_THRESHOLD_MB;
export const MAX_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB =
  MAX_OPTIMIZE_SIZE_THRESHOLD_MB;

export type GalleryBaseWidthMode = "service" | "custom";
export type GalleryImageLoadMode = "thumbnail" | "original" | "optimized";
export type GalleryQuickActionsDisplayMode =
  | "footer-below"
  | "footer-below-combined"
  | "hover-overlay-bottom"
  | "hover-overlay-bottom-combined"
  | "overlay-bottom"
  | "overlay-bottom-combined"
  | "footer-strip-combined"
  | "button-combined"
  | "hidden";
type GallerySettingsState = {
  minLanes: number;
  maxLanes: number;
  expandImages: boolean;
  quickActionsDisplayMode: GalleryQuickActionsDisplayMode;
  imageLoadMode: GalleryImageLoadMode;
  renderQuality: number;
  optimizeSizeThresholdMB: number;
  showFooter: boolean;
  showScrollBadge: boolean;
  enableHoverZoom: boolean;
  baseWidthMode: GalleryBaseWidthMode;
  customBaseWidth: number;
  horizontalGap: number;
  verticalGap: number;
  reflowDuration: number;
  entryDuration: number;
  hoverZoomDuration: number;
  imageBackground: ImageBackground;
  linkImageBackground: boolean;
  lastOpenSection: string;
  actions: {
    setLanesRange: (min: number, max: number) => void;
    setExpandImages: (expand: boolean) => void;
    setQuickActionsDisplayMode: (mode: GalleryQuickActionsDisplayMode) => void;
    setImageLoadMode: (mode: GalleryImageLoadMode) => void;
    setRenderQuality: (quality: number) => void;
    setOptimizeSizeThresholdMB: (sizeMB: number) => void;
    setShowFooter: (show: boolean) => void;
    setShowScrollBadge: (show: boolean) => void;
    setEnableHoverZoom: (enable: boolean) => void;
    setBaseWidthMode: (mode: GalleryBaseWidthMode) => void;
    setCustomBaseWidth: (width: number) => void;
    setHorizontalGap: (gap: number) => void;
    setVerticalGap: (gap: number) => void;
    setReflowDuration: (duration: number) => void;
    setEntryDuration: (duration: number) => void;
    setHoverZoomDuration: (duration: number) => void;
    setImageBackground: (bg: ImageBackground) => void;
    setLinkImageBackground: (link: boolean) => void;
    setLastOpenSection: (section: string) => void;
    reset: () => void;
  };
};

type LegacyGallerySettingsState = Partial<GallerySettingsState> & {
  loadFullSizeImages?: boolean;
};

const useGallerySettingsStore = create<GallerySettingsState>()(
  persist(
    (set, _get, store) => ({
      minLanes: MIN_GALLERY_LANES,
      maxLanes: MAX_GALLERY_LANES,
      expandImages: true,
      quickActionsDisplayMode: "hover-overlay-bottom",
      imageLoadMode: "thumbnail",
      renderQuality: DEFAULT_GALLERY_RENDER_QUALITY,
      optimizeSizeThresholdMB: DEFAULT_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB,
      showFooter: true,
      showScrollBadge: true,
      enableHoverZoom: true,
      baseWidthMode: "service",
      customBaseWidth: DEFAULT_THUMBNAIL_SIZE,
      horizontalGap: DEFAULT_GALLERY_HORIZONTAL_GAP,
      verticalGap: DEFAULT_GALLERY_VERTICAL_GAP,
      reflowDuration: DEFAULT_GALLERY_REFLOW_DURATION,
      entryDuration: DEFAULT_GALLERY_ENTRY_DURATION,
      hoverZoomDuration: DEFAULT_GALLERY_HOVER_ZOOM_DURATION,
      imageBackground: "average",
      linkImageBackground: true,
      lastOpenSection: "layout",
      actions: {
        setLanesRange: (minLanes: number, maxLanes: number) =>
          set({ minLanes, maxLanes }),
        setExpandImages: (expandImages: boolean) => set({ expandImages }),
        setQuickActionsDisplayMode: (quickActionsDisplayMode) =>
          set({ quickActionsDisplayMode }),
        setImageLoadMode: (imageLoadMode: GalleryImageLoadMode) =>
          set({ imageLoadMode }),
        setRenderQuality: (renderQuality: number) =>
          set({
            renderQuality: Math.min(
              MAX_GALLERY_RENDER_QUALITY,
              Math.max(MIN_GALLERY_RENDER_QUALITY, renderQuality),
            ),
          }),
        setOptimizeSizeThresholdMB: (optimizeSizeThresholdMB: number) =>
          set({
            optimizeSizeThresholdMB: normalizeOptimizeSizeThresholdMB(
              optimizeSizeThresholdMB,
            ),
          }),
        setShowFooter: (showFooter: boolean) => set({ showFooter }),
        setShowScrollBadge: (showScrollBadge: boolean) =>
          set({ showScrollBadge }),
        setEnableHoverZoom: (enableHoverZoom: boolean) =>
          set({ enableHoverZoom }),
        setBaseWidthMode: (baseWidthMode: GalleryBaseWidthMode) =>
          set({ baseWidthMode }),
        setCustomBaseWidth: (customBaseWidth: number) =>
          set({ customBaseWidth }),
        setHorizontalGap: (horizontalGap: number) => set({ horizontalGap }),
        setVerticalGap: (verticalGap: number) => set({ verticalGap }),
        setReflowDuration: (reflowDuration: number) => set({ reflowDuration }),
        setEntryDuration: (entryDuration: number) => set({ entryDuration }),
        setHoverZoomDuration: (hoverZoomDuration: number) =>
          set({ hoverZoomDuration }),
        setImageBackground: (imageBackground: ImageBackground) =>
          set({ imageBackground }),
        setLinkImageBackground: (linkImageBackground: boolean) =>
          set({ linkImageBackground }),
        setLastOpenSection: (lastOpenSection: string) =>
          set({ lastOpenSection }),
        reset: () => set(store.getInitialState()),
      },
    }),
    {
      name: "hyaway-gallery-settings",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ actions, ...rest }) => rest,
      migrate: (persisted, version) => {
        if (version < 1) {
          const state = persisted as LegacyGallerySettingsState;

          return {
            ...state,
            imageLoadMode: state.loadFullSizeImages ? "original" : "thumbnail",
            loadFullSizeImages: undefined,
          };
        }

        return persisted;
      },
    },
  ),
);

export const useGalleryMinLanes = () =>
  useGallerySettingsStore((state) => state.minLanes);

export const useGalleryMaxLanes = () =>
  useGallerySettingsStore((state) => state.maxLanes);

export const useGalleryExpandImages = () =>
  useGallerySettingsStore((state) => state.expandImages);

export const useGalleryQuickActionsDisplayMode = () =>
  useGallerySettingsStore((state) => state.quickActionsDisplayMode);

export const useGalleryImageLoadMode = () =>
  useGallerySettingsStore((state) => state.imageLoadMode);

export const useGalleryRenderQuality = () =>
  useGallerySettingsStore((state) => state.renderQuality);

export const useGalleryOptimizeSizeThresholdMB = () =>
  useGallerySettingsStore((state) => state.optimizeSizeThresholdMB);

export const useGalleryShowFooter = () =>
  useGallerySettingsStore((state) => state.showFooter);

export const useGalleryShowScrollBadge = () =>
  useGallerySettingsStore((state) => state.showScrollBadge);

export const useGalleryEnableHoverZoom = () =>
  useGallerySettingsStore((state) => state.enableHoverZoom);

export const useGalleryBaseWidthMode = () =>
  useGallerySettingsStore((state) => state.baseWidthMode);

export const useGalleryCustomBaseWidth = () =>
  useGallerySettingsStore((state) => state.customBaseWidth);

export const useGalleryHorizontalGap = () =>
  useGallerySettingsStore((state) => state.horizontalGap);

export const useGalleryVerticalGap = () =>
  useGallerySettingsStore((state) => state.verticalGap);

export const useGalleryReflowDuration = () =>
  useGallerySettingsStore((state) => state.reflowDuration);

export const useGalleryEntryDuration = () =>
  useGallerySettingsStore((state) => state.entryDuration);

export const useGalleryHoverZoomDuration = () =>
  useGallerySettingsStore((state) => state.hoverZoomDuration);

export const useGalleryImageBackground = () =>
  useGallerySettingsStore((state) => state.imageBackground);

export const useGalleryLinkImageBackground = () =>
  useGallerySettingsStore((state) => state.linkImageBackground);

export const useGalleryLastOpenSection = () =>
  useGallerySettingsStore((state) => state.lastOpenSection);

export const useGallerySettingsActions = () =>
  useGallerySettingsStore((state) => state.actions);

// Sync settings across tabs
setupCrossTabSync(useGallerySettingsStore);
