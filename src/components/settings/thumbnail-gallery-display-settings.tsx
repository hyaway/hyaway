// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useState, useSyncExternalStore } from "react";
import { IconAlertTriangle, IconBrowser } from "@tabler/icons-react";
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
  useGalleryHorizontalGap,
  useGalleryHoverZoomDuration,
  useGalleryImageBackground,
  useGalleryImageLoadMode,
  useGalleryLastOpenSection,
  useGalleryLinkImageBackground,
  useGalleryMaxLanes,
  useGalleryMinLanes,
  useGalleryOptimizeSizeThresholdMB,
  useGalleryQuickActionsDisplayMode,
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
  areStatusListsEqual,
  useDefaultGalleryHiddenStatuses,
  useGalleryFilterActions,
  useGalleryHiddenStatuses,
  useHasGalleryFilterOverride,
} from "@/stores/gallery-filter-store";
import {
  useTagsSettingsActions,
  useTagsSortMode,
} from "@/stores/tags-settings-store";
import { Permission } from "@/integrations/hydrus-api/models";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { Accordion } from "@/components/ui-primitives/accordion";
import { Button } from "@/components/ui-primitives/button";
import { Label } from "@/components/ui-primitives/label";
import { Switch } from "@/components/ui-primitives/switch";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
} from "@/components/ui-primitives/select";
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
import { SettingsSubheading } from "./settings-ui";
import { FileActionPicker } from "./file-action-picker";
import {
  FileSimilarSearchActionEditor,
  FileTagSearchActionEditor,
  FileRatingActionEditor as RatingEditor,
  FileTagActionEditor as TagEditor,
} from "./file-action-configuration-editor";
import {
  AccordionSection,
  RangeSliderField,
  SliderField,
  SwitchField,
} from "./setting-fields";
import type { TagsSortMode } from "@/stores/tags-settings-store";
import type { ThumbnailAction } from "@/stores/thumbnail-interaction-settings-store";
import type {
  GalleryImageLoadMode,
  GalleryQuickActionsDisplayMode,
} from "@/stores/gallery-settings-store";
import type { FileStatusFilter } from "@/stores/gallery-filter-store";
import type { ImageBackground } from "@/stores/file-viewer-settings-store";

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
export const TAGS_SIDEBAR_SETTINGS_TITLE = "Tags sidebar";

const QUICK_ACTIONS_DISPLAY_LABELS: Record<
  GalleryQuickActionsDisplayMode,
  string
> = {
  "hover-overlay-bottom": "Hover overlay",
  "hover-overlay-bottom-combined": "Hover overlay · menu",
  "overlay-bottom": "Overlay",
  "overlay-bottom-combined": "Overlay · menu",
  "button-combined": "Floating menu button",
  "footer-below": "Footer",
  "footer-below-combined": "Footer · menu",
  "footer-strip-combined": "File info strip · menu",
  hidden: "Hidden",
};

const QUICK_ACTIONS_DISPLAY_GROUPS = [
  {
    label: "On thumbnail",
    modes: [
      "hover-overlay-bottom",
      "hover-overlay-bottom-combined",
      "overlay-bottom",
      "overlay-bottom-combined",
      "button-combined",
    ],
  },
  {
    label: "Below thumbnail",
    modes: ["footer-below", "footer-below-combined", "footer-strip-combined"],
  },
] as const satisfies ReadonlyArray<{
  label: string;
  modes: ReadonlyArray<GalleryQuickActionsDisplayMode>;
}>;

const DEFAULT_VISIBLE_STATUS_OPTIONS: ReadonlyArray<{
  value: FileStatusFilter;
  label: string;
}> = [
  { value: "inbox", label: "Inbox" },
  { value: "archived", label: "Archived" },
  { value: "trashed", label: "Trashed" },
  { value: "deleted", label: "Permanently deleted" },
];

export function GalleryDefaultFilterSettings({
  idPrefix = "",
  filterViewKey,
  settingsPage = false,
}: {
  idPrefix?: string;
  filterViewKey?: string;
  settingsPage?: boolean;
}) {
  const viewKey = settingsPage ? undefined : filterViewKey;
  const defaultHiddenStatuses = useDefaultGalleryHiddenStatuses();
  const viewHiddenStatuses = useGalleryHiddenStatuses(viewKey);
  const hasOverride = useHasGalleryFilterOverride(viewKey);
  const {
    toggleDefaultStatusVisible,
    toggleStatusVisible,
    showAllStatuses,
    hideAllStatuses,
    resetViewToDefault,
    setViewAsDefault,
  } = useGalleryFilterActions();

  const hiddenStatuses = viewKey ? viewHiddenStatuses : defaultHiddenStatuses;
  const hiddenCount = hiddenStatuses.length;
  const differsFromDefault =
    viewKey !== undefined &&
    !areStatusListsEqual(viewHiddenStatuses, defaultHiddenStatuses);

  return (
    <div className="flex flex-col gap-3">
      <span className="text-muted-foreground text-xs">
        {viewKey ? "For this gallery." : "Shown by default in galleries."}
      </span>
      {DEFAULT_VISIBLE_STATUS_OPTIONS.map(({ value, label }) => (
        <SwitchField
          key={value}
          id={`${idPrefix}gallery-show-${value}-switch`}
          label={label}
          checked={!hiddenStatuses.includes(value)}
          onCheckedChange={() =>
            viewKey
              ? toggleStatusVisible(viewKey, value)
              : toggleDefaultStatusVisible(value)
          }
        />
      ))}
      {viewKey && (
        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              hiddenCount === 0
                ? hideAllStatuses(viewKey)
                : showAllStatuses(viewKey)
            }
          >
            {hiddenCount === 0 ? "Hide all" : "Show all"}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!hasOverride}
            onClick={() => resetViewToDefault(viewKey)}
          >
            Reset to default
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!differsFromDefault}
            onClick={() => setViewAsDefault(viewKey)}
          >
            Set as default
          </Button>
        </div>
      )}
    </div>
  );
}

export function GalleryHorizontalGapSettings({
  idPrefix = "",
  label = "Between columns",
}: {
  idPrefix?: string;
  label?: string;
}) {
  const value = useGalleryHorizontalGap();
  const { setHorizontalGap } = useGallerySettingsActions();
  return (
    <SliderField
      id={`${idPrefix}horizontal-gap-slider`}
      label={label}
      value={value}
      min={0}
      max={MAX_GALLERY_GAP}
      step={1}
      onValueChange={setHorizontalGap}
      formatValue={(v) => `${v}px`}
    />
  );
}

export function GalleryEntryAnimationSettings({
  idPrefix = "",
}: {
  idPrefix?: string;
}) {
  const value = useGalleryEntryDuration();
  const { setEntryDuration } = useGallerySettingsActions();
  return (
    <SliderField
      id={`${idPrefix}entry-duration-slider`}
      label="Entry animation"
      value={value}
      min={0}
      max={MAX_GALLERY_ENTRY_DURATION}
      step={50}
      onValueChange={setEntryDuration}
      formatValue={(v) => (v === 0 ? "Off" : `${v}ms`)}
    />
  );
}

export function GalleryBackgroundSettings({
  settingsPage = false,
}: {
  settingsPage?: boolean;
}) {
  const galleryBackground = useGalleryImageBackground();
  const linked = useGalleryLinkImageBackground();
  const viewerBackground = useImageBackground();
  const { setImageBackground, setLinkImageBackground } =
    useGallerySettingsActions();
  const { setImageBackground: setViewerBackground } =
    useFileViewerSettingsActions();

  const handleBackgroundChange = (value: ImageBackground) => {
    setImageBackground(value);
    if (linked) setViewerBackground(value);
  };

  return (
    <div className="@container/bg flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <Label>Image background</Label>
        {settingsPage && (
          <label className="text-muted-foreground flex cursor-pointer items-center gap-2 text-sm">
            <Switch
              checked={linked}
              onCheckedChange={(value) => {
                setLinkImageBackground(value);
                if (value) setViewerBackground(galleryBackground);
              }}
            />
            Sync with viewer
          </label>
        )}
      </div>
      <ToggleGroup
        value={[linked ? viewerBackground : galleryBackground]}
        onValueChange={(value) => {
          const newValue = value[0] as ImageBackground | undefined;
          if (newValue) handleBackgroundChange(newValue);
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
  );
}

export function GalleryHoverSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const enabled = useGalleryEnableHoverZoom();
  const duration = useGalleryHoverZoomDuration();
  const { setEnableHoverZoom, setHoverZoomDuration } =
    useGallerySettingsActions();
  return (
    <>
      <SwitchField
        id={`${idPrefix}enable-hover-zoom-switch`}
        label="Hover zoom"
        checked={enabled}
        onCheckedChange={setEnableHoverZoom}
      />
      {enabled && (
        <SliderField
          id={`${idPrefix}hover-scale-duration-slider`}
          label="Hover zoom duration"
          value={duration}
          min={0}
          max={MAX_GALLERY_HOVER_SCALE_DURATION}
          step={25}
          onValueChange={setHoverZoomDuration}
          formatValue={(v) => (v === 0 ? "Instant" : `${v}ms`)}
        />
      )}
    </>
  );
}

export function GalleryQuickActionsDisplaySettings({
  idPrefix = "",
}: {
  idPrefix?: string;
}) {
  const mode = useGalleryQuickActionsDisplayMode();
  const { setQuickActionsDisplayMode } = useGallerySettingsActions();
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${idPrefix}quick-actions-display`}>
        Quick actions display
      </Label>
      <Select<GalleryQuickActionsDisplayMode>
        value={mode}
        onValueChange={(value) => {
          if (value) setQuickActionsDisplayMode(value);
        }}
      >
        <SelectTrigger
          id={`${idPrefix}quick-actions-display`}
          className="w-full"
        >
          <span className="truncate">{QUICK_ACTIONS_DISPLAY_LABELS[mode]}</span>
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false}>
          {QUICK_ACTIONS_DISPLAY_GROUPS.map(({ label, modes }) => (
            <SelectGroup key={label}>
              <SelectLabel>{label}</SelectLabel>
              {modes.map((item) => (
                <SelectItem key={item} value={item}>
                  {QUICK_ACTIONS_DISPLAY_LABELS[item]}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
          <SelectSeparator />
          <SelectGroup>
            <SelectItem value="hidden">
              {QUICK_ACTIONS_DISPLAY_LABELS.hidden}
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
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
  /** Active gallery view key for per-gallery Show files controls */
  filterViewKey?: string;
}

export function ThumbnailGalleryDisplaySettings({
  idPrefix = "",
  openMultiple = false,
  defaultOpen = false,
  settingsPage = false,
  filterViewKey,
}: ThumbnailGalleryDisplaySettingsProps) {
  const windowWidth = useWindowWidth();
  const galleryMinLanes = useGalleryMinLanes();
  const galleryMaxLanes = useGalleryMaxLanes();
  const galleryExpandImages = useGalleryExpandImages();
  const galleryShowScrollBadge = useGalleryShowScrollBadge();
  const thumbnailActions = useThumbnailActionBindings();
  const galleryBaseWidthMode = useGalleryBaseWidthMode();
  const galleryCustomBaseWidth = useGalleryCustomBaseWidth();
  const galleryHorizontalGap = useGalleryHorizontalGap();
  const galleryVerticalGap = useGalleryVerticalGap();
  const galleryReflowDuration = useGalleryReflowDuration();
  const galleryShowFooter = useGalleryShowFooter();
  const galleryImageLoadMode = useGalleryImageLoadMode();
  const galleryRenderQuality = useGalleryRenderQuality();
  const galleryOptimizeSizeThresholdMB = useGalleryOptimizeSizeThresholdMB();
  const galleryLastOpenSection = useGalleryLastOpenSection();
  const { hasPermission } = usePermissions();
  const canManageDatabase = hasPermission(Permission.MANAGE_DATABASE);

  // Check if min lanes would overflow the window width
  const minLayoutWidth =
    galleryMinLanes * (galleryCustomBaseWidth + galleryHorizontalGap);
  const isColumnsDestructive = minLayoutWidth > windowWidth;

  const {
    setLanesRange,
    setExpandImages,
    setShowScrollBadge,
    setBaseWidthMode,
    setCustomBaseWidth,
    setVerticalGap,
    setReflowDuration,
    setImageLoadMode,
    setRenderQuality,
    setOptimizeSizeThresholdMB,
    setShowFooter,
    setLastOpenSection,
  } = useGallerySettingsActions();
  const { setPrimaryAction, setSecondaryAction } =
    useThumbnailInteractionSettingsActions();

  // Switch to custom mode if Hydrus option is unavailable due to missing permission
  if (!canManageDatabase && galleryBaseWidthMode === "service") {
    setBaseWidthMode("custom");
  }

  // Track which section was last opened (only when not on settings page with multiple open)
  const [openSections, setOpenSections] = useState<Array<string>>(() => {
    if (!defaultOpen || !galleryLastOpenSection) return [];
    switch (galleryLastOpenSection) {
      case "spacing":
      case "animation":
      case "tags":
        return ["layout"];
      case "image-loading":
        return ["thumbnails"];
      default:
        return [galleryLastOpenSection];
    }
  });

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
      <AccordionSection value="layout" title="Gallery">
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
        <SettingsSubheading className="border-border border-t pt-4">
          Spacing
        </SettingsSubheading>
        <GalleryHorizontalGapSettings idPrefix={idPrefix} />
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
        <SettingsSubheading className="border-border border-t pt-4">
          Animation
        </SettingsSubheading>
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
        <GalleryEntryAnimationSettings idPrefix={idPrefix} />
      </AccordionSection>

      <AccordionSection value="filter" title="Show files">
        <GalleryDefaultFilterSettings
          idPrefix={idPrefix}
          filterViewKey={filterViewKey}
          settingsPage={settingsPage}
        />
      </AccordionSection>

      <AccordionSection value="thumbnails" title="Thumbnails">
        <GalleryBackgroundSettings settingsPage={settingsPage} />
        <SwitchField
          id={`${idPrefix}show-footer-switch`}
          label="Show footer strip"
          description="Show the metadata strip below gallery images"
          checked={galleryShowFooter}
          onCheckedChange={setShowFooter}
        />
        <SettingsSubheading className="border-border border-t pt-4">
          Image loading
        </SettingsSubheading>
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
            </>
          )}
        </div>
        <SettingsSubheading className="border-border border-t pt-4">
          Hover
        </SettingsSubheading>
        <GalleryHoverSettings idPrefix={idPrefix} />
      </AccordionSection>

      <AccordionSection value="interaction" title="Thumbnail interaction">
        <div className="flex flex-col gap-3">
          <SettingsSubheading>Click behavior</SettingsSubheading>
          {actionRows.map((binding) => {
            const { label } = binding;
            const id = `${idPrefix}thumbnail-action-${binding.id}`;
            return (
              <div key={binding.id} className="flex flex-col gap-3">
                <Label htmlFor={id}>{label}</Label>
                <FileActionPicker
                  id={id}
                  label={label}
                  action={binding.action}
                  mode={binding.secondary ? "secondary" : "primary"}
                  unassignedLabel={
                    binding.secondary ? "Browser context menu" : undefined
                  }
                  unassignedIcon={binding.secondary ? IconBrowser : undefined}
                  onChange={binding.onChange}
                />
                {binding.action.type === "rating" ||
                binding.action.type === "ratingMenu" ? (
                  <RatingEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : binding.action.type === "tag" ? (
                  <TagEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : binding.action.type === "tagSearch" ? (
                  <FileTagSearchActionEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : binding.action.type === "similarSearch" ? (
                  <FileSimilarSearchActionEditor
                    action={binding.action}
                    onChange={binding.onChange}
                  />
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="border-border border-t pt-4">
          <GalleryQuickActionsDisplaySettings idPrefix={idPrefix} />
        </div>
      </AccordionSection>
    </Accordion>
  );
}

export function TagsSidebarSettings({ idPrefix = "" }: { idPrefix?: string }) {
  const tagsSortMode = useTagsSortMode();
  const { setSortMode } = useTagsSettingsActions();

  return (
    <div className="flex flex-col gap-3">
      <Label htmlFor={`${idPrefix}tags-sort-toggle`}>Sort tags by</Label>
      <ToggleGroup
        id={`${idPrefix}tags-sort-toggle`}
        value={[tagsSortMode]}
        onValueChange={(value) => {
          const newValue = value[0] as TagsSortMode | undefined;
          if (newValue) setSortMode(newValue);
        }}
        variant="outline"
      >
        <ToggleGroupItem value="count">Count</ToggleGroupItem>
        <ToggleGroupItem value="namespace">Namespace</ToggleGroupItem>
      </ToggleGroup>
    </div>
  );
}
