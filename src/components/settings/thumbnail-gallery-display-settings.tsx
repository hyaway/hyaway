// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState, useSyncExternalStore } from "react";
import {
  IconAlertTriangle,
  IconBrowser,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import {
  AccordionSection,
  RangeSliderField,
  SliderField,
  SwitchField,
} from "./setting-fields";
import {
  ThumbnailRatingActionEditor as RatingEditor,
  ThumbnailTagActionEditor as TagEditor,
} from "./thumbnail-action-configuration-editor";
import type { Icon } from "@tabler/icons-react";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";
import type { GalleryImageLoadMode } from "@/stores/gallery-settings-store";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type { TagsSortMode } from "@/stores/tags-settings-store";
import {
  MAX_GALLERY_BASE_WIDTH,
  MAX_GALLERY_ENTRY_DURATION,
  MAX_GALLERY_GAP,
  MAX_GALLERY_HOVER_SCALE_DURATION,
  MAX_GALLERY_LANES,
  MAX_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB,
  MAX_GALLERY_REFLOW_DURATION,
  MAX_GALLERY_RENDER_QUALITY,
  MIN_GALLERY_BASE_WIDTH,
  MIN_GALLERY_LANES,
  MIN_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB,
  MIN_GALLERY_RENDER_QUALITY,
  useGalleryBaseWidthMode,
  useGalleryCustomBaseWidth,
  useGalleryEnableHoverZoom,
  useGalleryEntryDuration,
  useGalleryExpandImages,
  useGalleryExpandQuickActions,
  useGalleryHorizontalGap,
  useGalleryHoverZoomDuration,
  useGalleryImageBackground,
  useGalleryImageLoadMode,
  useGalleryLastOpenSection,
  useGalleryLinkImageBackground,
  useGalleryMaxLanes,
  useGalleryMinLanes,
  useGalleryOptimizeSizeThresholdMB,
  useGalleryReflowDuration,
  useGalleryRenderQuality,
  useGallerySettingsActions,
  useGalleryShowFooter,
  useGalleryShowScrollBadge,
  useGalleryVerticalGap,
} from "@/stores/gallery-settings-store";
import {
  useThumbnailActionBindings,
  useThumbnailInteractionSettingsActions,
} from "@/stores/thumbnail-interaction-settings-store";
import {
  useFileViewerSettingsActions,
  useImageBackground,
} from "@/stores/file-viewer-settings-store";
import {
  useTagsSettingsActions,
  useTagsSortMode,
} from "@/stores/tags-settings-store";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { Accordion } from "@/components/ui-primitives/accordion";
import { Label } from "@/components/ui-primitives/label";
import { Button } from "@/components/ui-primitives/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui-primitives/select";
import {
  THUMBNAIL_ACTION_DEFINITIONS,
  createThumbnailAction,
  isThumbnailActionType,
  isThumbnailButtonAction,
  isThumbnailButtonActionType,
} from "@/components/thumbnail-gallery/thumbnail-action-definitions";
import { Switch } from "@/components/ui-primitives/switch";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/ui-primitives/toggle-group";
import { PERMISSION_LABELS } from "@/integrations/hydrus-api/permissions";
import {
  formatOptimizeSizeThresholdMB,
  sizeThresholdToSliderValue,
  sliderValueToSizeThreshold,
} from "@/lib/optimize-image-settings";

function subscribeToWindowSize(callback: () => void) {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

function getWindowWidth() {
  return window.innerWidth;
}

function useWindowWidth() {
  return useSyncExternalStore(subscribeToWindowSize, getWindowWidth);
}

export const THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE = "Thumbnail gallery";

const THUMBNAIL_ACTION_GROUPS = [
  { label: "General", actions: ["none", "contextMenu"] },
  { label: "Ratings & tags", actions: ["rating", "tag"] },
  {
    label: "File management",
    actions: ["archive", "trash", "scratchpad", "hideFromView"],
  },
  {
    label: "Open & download",
    actions: [
      "open",
      "openInNewTab",
      "openOriginal",
      "openThumbnail",
      "download",
    ],
  },
] as const satisfies ReadonlyArray<{
  label: string;
  actions: ReadonlyArray<ThumbnailAction["type"]>;
}>;

function ThumbnailActionPicker({
  id,
  label,
  action,
  onChange,
  buttonActionOnly = false,
  unassignedLabel = "No action",
  unassignedIcon = THUMBNAIL_ACTION_DEFINITIONS.none.icon,
}: {
  id: string;
  label: string;
  action: ThumbnailAction;
  onChange: (action: ThumbnailAction) => void;
  buttonActionOnly?: boolean;
  unassignedLabel?: string;
  unassignedIcon?: Icon;
}) {
  const definition = THUMBNAIL_ACTION_DEFINITIONS[action.type];
  const SelectedIcon =
    action.type === "none" ? unassignedIcon : definition.icon;

  return (
    <Select
      value={action.type}
      onValueChange={(value) => {
        if (isThumbnailActionType(value)) {
          onChange(createThumbnailAction(value));
        }
      }}
    >
      <SelectTrigger id={id} aria-label={label} className="w-full">
        <SelectValue>
          <SelectedIcon />
          {action.type === "none" ? unassignedLabel : definition.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        {THUMBNAIL_ACTION_GROUPS.map(({ label: groupLabel, actions }) => {
          const options = actions.filter(
            (type) => !buttonActionOnly || isThumbnailButtonActionType(type),
          );
          if (options.length === 0) return null;
          return (
            <SelectGroup key={groupLabel}>
              <SelectLabel>{groupLabel}</SelectLabel>
              {options.map((type) => {
                const option = THUMBNAIL_ACTION_DEFINITIONS[type];
                const OptionIcon =
                  type === "none" ? unassignedIcon : option.icon;
                return (
                  <SelectItem key={type} value={type}>
                    <OptionIcon />
                    {type === "none" ? unassignedLabel : option.label}
                  </SelectItem>
                );
              })}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}

export interface ThumbnailGalleryDisplaySettingsProps {
  idPrefix?: string;
  /** When true, allows multiple sections to be open at the same time */
  openMultiple?: boolean;
  /** When false, all accordion sections start collapsed */
  defaultOpen?: boolean;
  /** When true, styles the settings for use on a settings page */
  settingsPage?: boolean;
}

export function ThumbnailGalleryDisplaySettings({
  idPrefix = "",
  openMultiple = false,
  defaultOpen = false,
  settingsPage = false,
}: ThumbnailGalleryDisplaySettingsProps) {
  const windowWidth = useWindowWidth();
  const galleryMinLanes = useGalleryMinLanes();
  const galleryMaxLanes = useGalleryMaxLanes();
  const galleryExpandImages = useGalleryExpandImages();
  const galleryExpandQuickActions = useGalleryExpandQuickActions();
  const galleryShowScrollBadge = useGalleryShowScrollBadge();
  const galleryEnableHoverZoom = useGalleryEnableHoverZoom();
  const thumbnailActions = useThumbnailActionBindings();
  const galleryBaseWidthMode = useGalleryBaseWidthMode();
  const galleryCustomBaseWidth = useGalleryCustomBaseWidth();
  const galleryHorizontalGap = useGalleryHorizontalGap();
  const galleryVerticalGap = useGalleryVerticalGap();
  const galleryReflowDuration = useGalleryReflowDuration();
  const galleryEntryDuration = useGalleryEntryDuration();
  const galleryHoverZoomDuration = useGalleryHoverZoomDuration();
  const galleryShowFooter = useGalleryShowFooter();
  const galleryImageBackground = useGalleryImageBackground();
  const galleryLinkImageBackground = useGalleryLinkImageBackground();
  const galleryImageLoadMode = useGalleryImageLoadMode();
  const galleryRenderQuality = useGalleryRenderQuality();
  const galleryOptimizeSizeThresholdMB = useGalleryOptimizeSizeThresholdMB();
  const galleryLastOpenSection = useGalleryLastOpenSection();
  const fileViewerImageBackground = useImageBackground();
  const tagsSortMode = useTagsSortMode();
  const { hasPermission } = usePermissions();
  const canManageDatabase = hasPermission(Permission.MANAGE_DATABASE);
  const { setImageBackground: setFileViewerImageBackground } =
    useFileViewerSettingsActions();
  const { setSortMode: setTagsSortMode } = useTagsSettingsActions();

  // Check if min lanes would overflow the window width
  const minLayoutWidth =
    galleryMinLanes * (galleryCustomBaseWidth + galleryHorizontalGap);
  const isColumnsDestructive = minLayoutWidth > windowWidth;

  const {
    setLanesRange,
    setExpandImages,
    setExpandQuickActions,
    setShowScrollBadge,
    setEnableHoverZoom,
    setBaseWidthMode,
    setCustomBaseWidth,
    setHorizontalGap,
    setVerticalGap,
    setReflowDuration,
    setEntryDuration,
    setHoverZoomDuration,
    setImageBackground: setGalleryImageBackground,
    setLinkImageBackground,
    setImageLoadMode,
    setRenderQuality,
    setOptimizeSizeThresholdMB,
    setShowFooter,
    setLastOpenSection,
  } = useGallerySettingsActions();
  const {
    setPrimaryAction,
    setSecondaryAction,
    addButton,
    setButtonAction,
    removeButton,
  } = useThumbnailInteractionSettingsActions();

  // Switch to custom mode if Hydrus option is unavailable due to missing permission
  if (!canManageDatabase && galleryBaseWidthMode === "service") {
    setBaseWidthMode("custom");
  }

  // When linked, changing gallery background also updates file viewer background
  const handleImageBackgroundChange = (value: ImageBackground) => {
    setGalleryImageBackground(value);
    if (galleryLinkImageBackground) {
      setFileViewerImageBackground(value);
    }
  };

  // When enabling link, sync gallery background to file viewer
  const handleLinkChange = (linked: boolean) => {
    setLinkImageBackground(linked);
    if (linked) {
      setFileViewerImageBackground(galleryImageBackground);
    }
  };

  // Determine which background to show (use file viewer's when linked)
  const effectiveBackground = galleryLinkImageBackground
    ? fileViewerImageBackground
    : galleryImageBackground;

  // Track which section was last opened (only when not on settings page with multiple open)
  const [openSections, setOpenSections] = useState<Array<string>>(() =>
    defaultOpen && galleryLastOpenSection ? [galleryLastOpenSection] : [],
  );

  const handleAccordionChange = (value: Array<string>) => {
    setOpenSections(value);
    if (!openMultiple) {
      setLastOpenSection(value.length > 0 ? value[0] : "");
    }
  };

  const actionRows: Array<{
    id: string;
    label: string;
    action: ThumbnailAction;
    onChange: (action: ThumbnailAction) => void;
    secondary?: boolean;
  }> = [
    {
      id: "primary",
      label: "Primary action",
      action: thumbnailActions.primary,
      onChange: setPrimaryAction,
    },
    {
      id: "secondary",
      label: "Secondary action (right-click)",
      action: thumbnailActions.secondary,
      onChange: setSecondaryAction,
      secondary: true,
    },
  ];

  return (
    <Accordion
      multiple={openMultiple}
      value={openSections}
      onValueChange={handleAccordionChange}
      className="rounded-none border-0"
    >
      <AccordionSection value="layout" title="Layout">
        <RangeSliderField
          id={`${idPrefix}lanes-range-slider`}
          label={`Columns ${isColumnsDestructive ? "(will shrink)" : ""}`}
          minValue={galleryMinLanes}
          maxValue={galleryMaxLanes}
          min={MIN_GALLERY_LANES}
          max={MAX_GALLERY_LANES}
          step={1}
          onValueChange={setLanesRange}
          isDestructive={isColumnsDestructive}
        />
        <SwitchField
          id={`${idPrefix}expand-images-switch`}
          label="Stretch thumbnails to fill columns"
          checked={galleryExpandImages}
          onCheckedChange={setExpandImages}
        />
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3">
            <Label>Thumbnail width</Label>
            <ToggleGroup
              value={[galleryBaseWidthMode]}
              onValueChange={(values) => {
                const value = values[0];
                if (value === "service" || value === "custom") {
                  setBaseWidthMode(value);
                }
              }}
              variant="outline"
              size="sm"
            >
              <ToggleGroupItem value="service" disabled={!canManageDatabase}>
                Hydrus
              </ToggleGroupItem>
              <ToggleGroupItem value="custom">Custom</ToggleGroupItem>
            </ToggleGroup>
          </div>
          {!canManageDatabase && (
            <p className="text-destructive text-xs">
              Hydrus option disabled: missing{" "}
              <b>{PERMISSION_LABELS[Permission.MANAGE_DATABASE]}</b> permission
            </p>
          )}
          {galleryBaseWidthMode === "custom" && (
            <SliderField
              id={`${idPrefix}custom-base-width-slider`}
              label="Width"
              value={galleryCustomBaseWidth}
              min={MIN_GALLERY_BASE_WIDTH}
              max={MAX_GALLERY_BASE_WIDTH}
              step={10}
              onValueChange={setCustomBaseWidth}
              formatValue={(v) => `${v}px`}
            />
          )}
        </div>
        <SwitchField
          id={`${idPrefix}show-scroll-badge-switch`}
          label="Show scroll position"
          checked={galleryShowScrollBadge}
          onCheckedChange={setShowScrollBadge}
        />
      </AccordionSection>

      <AccordionSection value="spacing" title="Spacing">
        <SliderField
          id={`${idPrefix}horizontal-gap-slider`}
          label="Between columns"
          value={galleryHorizontalGap}
          min={0}
          max={MAX_GALLERY_GAP}
          step={1}
          onValueChange={setHorizontalGap}
          formatValue={(v) => `${v}px`}
        />
        <SliderField
          id={`${idPrefix}vertical-gap-slider`}
          label="Between rows"
          value={galleryVerticalGap}
          min={0}
          max={MAX_GALLERY_GAP}
          step={1}
          onValueChange={setVerticalGap}
          formatValue={(v) => `${v}px`}
        />
      </AccordionSection>

      <AccordionSection value="thumbnails" title="Thumbnails">
        <div className="@container/bg flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <Label>Image background</Label>
            {settingsPage && (
              <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-sm">
                <Switch
                  checked={galleryLinkImageBackground}
                  onCheckedChange={handleLinkChange}
                />
                Sync with viewer
              </label>
            )}
          </div>
          <ToggleGroup
            value={[effectiveBackground]}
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
              <span className="hidden @[12rem]/bg:inline"> from image</span>
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
        <SwitchField
          id={`${idPrefix}show-footer-switch`}
          label="Show footer strip"
          description="Show the metadata strip below gallery images"
          checked={galleryShowFooter}
          onCheckedChange={setShowFooter}
        />
      </AccordionSection>

      <AccordionSection value="interaction" title="Interaction">
        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">Quick actions</h3>
          <SwitchField
            id={`${idPrefix}expand-quick-actions-switch`}
            label="Show separately"
            description="Show quick actions as separate buttons on thumbnails"
            checked={galleryExpandQuickActions}
            onCheckedChange={setExpandQuickActions}
          />
          {thumbnailActions.buttons.map((button, index) => {
            const id = `${idPrefix}thumbnail-action-${button.id}`;
            return (
              <div key={button.id} className="flex items-end gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-3">
                  <Label htmlFor={id}>Quick action {index + 1}</Label>
                  <ThumbnailActionPicker
                    id={id}
                    label={`Quick action ${index + 1}`}
                    action={button.action}
                    buttonActionOnly
                    onChange={(action) => {
                      if (isThumbnailButtonAction(action)) {
                        setButtonAction(button.id, action);
                      }
                    }}
                  />
                  {button.action.type === "rating" ? (
                    <RatingEditor
                      action={button.action}
                      onChange={(action) => {
                        if (isThumbnailButtonAction(action)) {
                          setButtonAction(button.id, action);
                        }
                      }}
                    />
                  ) : button.action.type === "tag" ? (
                    <TagEditor
                      action={button.action}
                      onChange={(action) => {
                        if (isThumbnailButtonAction(action)) {
                          setButtonAction(button.id, action);
                        }
                      }}
                    />
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove quick action ${index + 1}`}
                  onClick={() => removeButton(button.id)}
                >
                  <IconX />
                </Button>
              </div>
            );
          })}
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => addButton({ type: "archive" })}
            >
              <IconPlus />
              Add quick action
            </Button>
          </div>
        </div>

        <div className="border-border flex flex-col gap-3 border-t pt-4">
          <h3 className="text-sm font-medium">Click behavior</h3>
          {actionRows.map((binding) => {
            const { label } = binding;
            const id = `${idPrefix}thumbnail-action-${binding.id}`;
            return (
              <div key={binding.id} className="flex flex-col gap-3">
                <Label htmlFor={id}>{label}</Label>
                <ThumbnailActionPicker
                  id={id}
                  label={label}
                  action={binding.action}
                  unassignedLabel={
                    binding.secondary ? "Browser context menu" : undefined
                  }
                  unassignedIcon={binding.secondary ? IconBrowser : undefined}
                  onChange={binding.onChange}
                />
                {binding.action.type === "rating" ? (
                  <RatingEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : binding.action.type === "tag" ? (
                  <TagEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </AccordionSection>

      <AccordionSection value="image-loading" title="Thumbnail image loading">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <Label>Source</Label>
          </div>
          <div className="text-muted-foreground space-y-1 text-xs">
            <p>
              Thumbnail uses Hydrus thumbnails, which are fastest for browsing.
            </p>
            <p>
              Optimized asks Hydrus for a smaller image, which can load faster
              with a small quality tradeoff.
            </p>
            <p>
              Full size uses the original image and will use much more
              bandwidth.
            </p>
          </div>
          <ToggleGroup
            value={[galleryImageLoadMode]}
            onValueChange={(value) => {
              const newValue = value[0] as GalleryImageLoadMode | undefined;
              if (newValue) setImageLoadMode(newValue);
            }}
            variant="outline"
            size="sm"
          >
            <ToggleGroupItem value="thumbnail">Thumbnail</ToggleGroupItem>
            <ToggleGroupItem value="optimized">Optimized</ToggleGroupItem>
            <ToggleGroupItem value="original">
              <IconAlertTriangle
                className="text-destructive size-4"
                aria-hidden="true"
              />
              Full size
            </ToggleGroupItem>
          </ToggleGroup>

          {galleryImageLoadMode === "optimized" && (
            <>
              <SliderField
                id={`${idPrefix}render-quality-slider`}
                label="Optimized quality"
                value={galleryRenderQuality}
                min={MIN_GALLERY_RENDER_QUALITY}
                max={MAX_GALLERY_RENDER_QUALITY}
                step={1}
                onValueChange={setRenderQuality}
                formatValue={(v) => `${v}`}
                commitOnRelease
              />
              <SliderField
                id={`${idPrefix}optimize-size-threshold-slider`}
                label="Optimize images over"
                value={sizeThresholdToSliderValue(
                  galleryOptimizeSizeThresholdMB,
                )}
                min={MIN_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB}
                max={MAX_GALLERY_OPTIMIZE_SIZE_THRESHOLD_MB + 1}
                step={1}
                onValueChange={(value) =>
                  setOptimizeSizeThresholdMB(sliderValueToSizeThreshold(value))
                }
                formatValue={(value) => {
                  const sizeMB = sliderValueToSizeThreshold(value);
                  return formatOptimizeSizeThresholdMB(sizeMB);
                }}
                commitOnRelease
              />
              <p className="text-muted-foreground text-xs">
                Images with decoded bitmaps over 32 MiB are also optimized.
              </p>
            </>
          )}
        </div>
      </AccordionSection>

      <AccordionSection value="animation" title="Animation">
        <SliderField
          id={`${idPrefix}reflow-duration-slider`}
          label="Layout transition"
          value={galleryReflowDuration}
          min={0}
          max={MAX_GALLERY_REFLOW_DURATION}
          step={50}
          onValueChange={setReflowDuration}
          formatValue={(v) => (v === 0 ? "Off" : `${v}ms`)}
        />
        <SliderField
          id={`${idPrefix}entry-duration-slider`}
          label="Entry animation"
          value={galleryEntryDuration}
          min={0}
          max={MAX_GALLERY_ENTRY_DURATION}
          step={50}
          onValueChange={setEntryDuration}
          formatValue={(v) => (v === 0 ? "Off" : `${v}ms`)}
        />
        <SwitchField
          id={`${idPrefix}enable-hover-zoom-switch`}
          label="Hover zoom"
          checked={galleryEnableHoverZoom}
          onCheckedChange={setEnableHoverZoom}
        />
        {galleryEnableHoverZoom && (
          <SliderField
            id={`${idPrefix}hover-scale-duration-slider`}
            label="Hover zoom duration"
            value={galleryHoverZoomDuration}
            min={0}
            max={MAX_GALLERY_HOVER_SCALE_DURATION}
            step={25}
            onValueChange={setHoverZoomDuration}
            formatValue={(v) => (v === 0 ? "Instant" : `${v}ms`)}
          />
        )}
      </AccordionSection>

      <AccordionSection value="tags" title="Tags sidebar">
        <div className="flex flex-col gap-3">
          <Label htmlFor={`${idPrefix}tags-sort-toggle`}>Sort tags by</Label>
          <ToggleGroup
            id={`${idPrefix}tags-sort-toggle`}
            value={[tagsSortMode]}
            onValueChange={(value) => {
              const newValue = value[0] as TagsSortMode | undefined;
              if (newValue) {
                setTagsSortMode(newValue);
              }
            }}
            variant="outline"
          >
            <ToggleGroupItem value="count">Count</ToggleGroupItem>
            <ToggleGroupItem value="namespace">Namespace</ToggleGroupItem>
          </ToggleGroup>
        </div>
      </AccordionSection>
    </Accordion>
  );
}
