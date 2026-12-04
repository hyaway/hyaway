// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import {
  MAX_INITIAL_PREVIEW_QUALITY,
  MIN_INITIAL_PREVIEW_QUALITY,
  useFileViewerSettingsActions,
  useFileViewerStartExpanded,
  useFillCanvasBackground,
  useImageBackground,
  useInitialPreviewQuality,
  useMediaAutoPlay,
  useMediaStartLooped,
  useMediaStartWithSound,
  useResizeInitialImage,
  useVideoStartExpanded,
} from "@/stores/file-viewer-settings-store";
import {
  useGalleryLinkImageBackground,
  useGallerySettingsActions,
} from "@/stores/gallery-settings-store";
import { Accordion } from "@/components/ui-primitives/accordion";
import { Label } from "@/components/ui-primitives/label";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import { SettingsSubheading } from "./settings-ui";
import { AccordionSection, SliderField, SwitchField } from "./setting-fields";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

export const FILE_VIEWER_SETTINGS_TITLE = "Media viewer";

export interface FileViewerSettingsProps {
  idPrefix?: string;
  /** When true, allows multiple sections to be open at the same time */
  openMultiple?: boolean;
  /** Which sections to open by default: 'none', 'default' (based on mime), or 'all' */
  defaultSections?: "none" | "default" | "all";
  /** Mime type of the current file - determines which section opens by default */
  mimeType?: string;
  /** Hide the "open expanded" settings for both images and videos */
  hideExpandedSettings?: boolean;
  /** Show the Review-specific display mode */
  showReviewDisplayMode?: boolean;
}

/** Determine which section should open based on mime type */
function getDefaultSection(mimeType?: string): string {
  if (!mimeType) return "image";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/") || mimeType.startsWith("audio/")) {
    return "video-audio";
  }
  return "image";
}

export function FileViewerSettings({
  idPrefix = "",
  openMultiple = false,
  defaultSections = "none",
  mimeType,
  hideExpandedSettings = false,
  showReviewDisplayMode = false,
}: FileViewerSettingsProps) {
  const fileViewerStartExpanded = useFileViewerStartExpanded();
  const imageBackground = useImageBackground();
  const fillCanvasBackground = useFillCanvasBackground();
  const resizeInitialImage = useResizeInitialImage();
  const initialPreviewQuality = useInitialPreviewQuality();
  const videoStartExpanded = useVideoStartExpanded();
  const mediaAutoPlay = useMediaAutoPlay();
  const mediaStartWithSound = useMediaStartWithSound();
  const mediaStartLooped = useMediaStartLooped();
  const {
    setStartExpanded,
    setImageBackground,
    setFillCanvasBackground,
    setResizeInitialImage,
    setInitialPreviewQuality,
    setVideoStartExpanded,
    setMediaAutoPlay,
    setMediaStartWithSound,
    setMediaStartLooped,
  } = useFileViewerSettingsActions();

  // Sync with gallery when linked
  const linkImageBackground = useGalleryLinkImageBackground();
  const { setImageBackground: setGalleryImageBackground } =
    useGallerySettingsActions();

  const handleImageBackgroundChange = (value: ImageBackground) => {
    setImageBackground(value);
    if (linkImageBackground) {
      setGalleryImageBackground(value);
    }
  };

  // Determine which sections to open by default
  const getDefaultSections = () => {
    if (defaultSections === "all")
      return [
        ...(!hideExpandedSettings || showReviewDisplayMode ? ["display"] : []),
        "image",
        "video-audio",
      ];
    if (defaultSections === "default") return [getDefaultSection(mimeType)];
    return [];
  };

  return (
    <Accordion
      multiple={openMultiple}
      defaultValue={getDefaultSections()}
      className="rounded-none border-0"
    >
      {(!hideExpandedSettings || showReviewDisplayMode) && (
        <AccordionSection value="display" title="Display">
          {!hideExpandedSettings && (
            <>
              <SwitchField
                id={`${idPrefix}file-viewer-start-expanded-switch`}
                label="Open images expanded"
                checked={fileViewerStartExpanded}
                onCheckedChange={setStartExpanded}
              />
              <SwitchField
                id={`${idPrefix}video-start-expanded-switch`}
                label="Open videos expanded"
                checked={videoStartExpanded}
                onCheckedChange={setVideoStartExpanded}
              />
            </>
          )}
          {showReviewDisplayMode && <ReviewDisplayMode />}
        </AccordionSection>
      )}
      <AccordionSection value="image" title="Image">
        <div className="@container/bg flex flex-col gap-4">
          <Label>Background</Label>
          <ToggleGroup
            value={[imageBackground]}
            onValueChange={(value) => {
              const newValue = value[0] as ImageBackground | undefined;
              if (newValue) handleImageBackgroundChange(newValue);
            }}
            variant="outline"
            size="sm"
            spacing={1}
            orientation="vertical"
            className="w-full"
          >
            <ToggleGroupItem value="solid">Solid</ToggleGroupItem>
            <ToggleGroupItem value="checkerboard">Checkerboard</ToggleGroupItem>
            <ToggleGroupItem value="average">
              Average
              <span className="sr-only @[12rem]/bg:not-sr-only">
                {" "}
                from image
              </span>
            </ToggleGroupItem>
          </ToggleGroup>
          <SwitchField
            id={`${idPrefix}fill-canvas-background-switch`}
            label="Fill canvas with background"
            checked={fillCanvasBackground}
            onCheckedChange={setFillCanvasBackground}
          />
        </div>
        <SettingsSubheading className="border-border border-t pt-4">
          Preview loading
        </SettingsSubheading>
        <SwitchField
          id={`${idPrefix}resize-initial-image-switch`}
          label="Ask Hydrus to resize preview image to fit screen"
          checked={resizeInitialImage}
          onCheckedChange={setResizeInitialImage}
        />
        {resizeInitialImage && (
          <>
            <SliderField
              id={`${idPrefix}initial-preview-quality-slider`}
              label="Resized image quality"
              value={initialPreviewQuality}
              min={MIN_INITIAL_PREVIEW_QUALITY}
              max={MAX_INITIAL_PREVIEW_QUALITY}
              step={1}
              onValueChange={setInitialPreviewQuality}
              commitOnRelease
            />
            <p className="text-muted-foreground text-xs">
              Expand or zoom in to load more detail automatically.
            </p>
          </>
        )}
      </AccordionSection>

      <AccordionSection value="video-audio" title="Video &amp; Audio">
        <SwitchField
          id={`${idPrefix}media-autoplay-switch`}
          label="Start automatically"
          checked={mediaAutoPlay}
          onCheckedChange={setMediaAutoPlay}
        />
        <SwitchField
          id={`${idPrefix}media-start-with-sound-switch`}
          label="Start with sound"
          checked={mediaStartWithSound}
          onCheckedChange={setMediaStartWithSound}
        />
        <SwitchField
          id={`${idPrefix}media-start-looped-switch`}
          label="Loop by default"
          checked={mediaStartLooped}
          onCheckedChange={setMediaStartLooped}
        />
      </AccordionSection>
    </Accordion>
  );
}

function ReviewDisplayMode() {
  const immersiveMode = useReviewImmersiveMode();
  const { setImmersiveMode } = useReviewSettingsActions();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <Label>Review display mode</Label>
        <span className="text-muted-foreground text-xs">
          Theater mode hides most UI during Review. Reset this in Review queue
          data settings.
        </span>
      </div>
      <ToggleGroup
        value={[immersiveMode ? "theater" : "regular"]}
        onValueChange={(value) => {
          if (value[0] === "regular" || value[0] === "theater") {
            setImmersiveMode(value[0] === "theater");
          }
        }}
        variant="outline"
        size="sm"
      >
        <ToggleGroupItem value="regular">Regular</ToggleGroupItem>
        <ToggleGroupItem value="theater">Theater</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
