// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useRef, useState } from "react";
import {
  audioText,
  captionsText,
  qualityText,
  settingsText,
  speedText,
} from "@videojs/core/i18n/text/menu";
import {
  Text,
  selectControls,
  useAudioTrackOptions,
  useCaptionsOptions,
  usePlaybackRateOptions,
  usePlayer,
  useQualityOptions,
} from "@videojs/react";
import {
  IconAdjustmentsFilled,
  IconDotsFilled,
  IconGaugeFilled,
  IconMessageCircleFilled,
  IconSubtitlesOff,
} from "@tabler/icons-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui-primitives/dropdown-menu";
import { getPlayerMenuSideOffset } from "@/components/videojs/player-menu-position";
import { Button } from "./button";
import { ButtonTooltip } from "./tooltip";
import type { ReactNode } from "react";

type PlayerOptions = NonNullable<
  | ReturnType<typeof useAudioTrackOptions>
  | ReturnType<typeof useCaptionsOptions>
  | ReturnType<typeof usePlaybackRateOptions>
  | ReturnType<typeof useQualityOptions>
>;

function OptionsMenu({
  options,
  icon,
  label,
}: {
  options: PlayerOptions | null;
  icon: ReactNode;
  label: ReactNode;
}) {
  if (!options || options.hidden) return null;
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger disabled={options.disabled}>
        {icon}
        <span>{label}</span>
        <span className="text-muted-foreground ml-auto max-w-24 truncate">
          {options.selectedLabel}
        </span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent data-slot="media-menu-content">
        <DropdownMenuRadioGroup
          value={options.value}
          onValueChange={options.setValue}
          aria-label={options.label}
        >
          {options.options.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              aria-label={option.ariaLabel}
              closeOnClick={false}
            >
              <span>
                {option.label}
                {"tier" in option && option.tier ? (
                  <sup className="pl-0.5 text-xs">{option.tier}</sup>
                ) : null}
              </span>
              {"badge" in option && option.badge ? (
                <span className="bg-muted rounded-sm px-1.5 text-xs">
                  {option.badge}
                </span>
              ) : null}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

function QualityMenu() {
  return (
    <OptionsMenu
      options={useQualityOptions()}
      label={<Text token={qualityText.key}>{qualityText.text}</Text>}
      icon={<IconAdjustmentsFilled className="size-4.5" aria-hidden />}
    />
  );
}

function AudioTrackMenu() {
  return (
    <OptionsMenu
      options={useAudioTrackOptions()}
      label={<Text token={audioText.key}>{audioText.text}</Text>}
      icon={<IconMessageCircleFilled className="size-4.5" aria-hidden />}
    />
  );
}

function PlaybackRateMenu() {
  return (
    <OptionsMenu
      options={usePlaybackRateOptions()}
      label={<Text token={speedText.key}>{speedText.text}</Text>}
      icon={<IconGaugeFilled className="size-4.5" aria-hidden />}
    />
  );
}

function CaptionsMenu() {
  return (
    <OptionsMenu
      options={useCaptionsOptions()}
      label={<Text token={captionsText.key}>{captionsText.text}</Text>}
      icon={<IconSubtitlesOff className="size-4.5" aria-hidden />}
    />
  );
}

export function SettingsMenu({
  children,
  media = "video",
}: { children?: ReactNode; media?: "video" | "audio" } = {}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const controls = usePlayer(selectControls);
  const requestControlsLock = controls?.requestControlsLock;
  useEffect(() => {
    if (open && requestControlsLock) return requestControlsLock();
  }, [open, requestControlsLock]);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <span ref={anchorRef} className="inline-flex">
        <ButtonTooltip
          label={<Text token={settingsText.key}>{settingsText.text}</Text>}
        >
          <DropdownMenuTrigger
            ref={triggerRef}
            render={<Button />}
            className="media-max-3xs:hidden"
            onPointerDown={(event) => event.stopPropagation()}
            onPointerUp={(event) => event.stopPropagation()}
            onClick={(event) => event.stopPropagation()}
          >
            <IconDotsFilled
              aria-hidden
              className="col-start-1 row-start-1 size-4.5"
            />
            <Text className="sr-only" token={settingsText.key}>
              {settingsText.text}
            </Text>
          </DropdownMenuTrigger>
        </ButtonTooltip>
      </span>
      <DropdownMenuContent
        data-slot="media-menu-content"
        anchor={anchorRef}
        side="top"
        align="center"
        sideOffset={() => getPlayerMenuSideOffset(anchorRef.current)}
        className="w-auto min-w-48"
        onKeyDownCapture={(event) => {
          if (
            event.key !== "Tab" ||
            !(event.target instanceof Element) ||
            event.target.closest('[role="menu"]') === event.currentTarget
          )
            return;
          // Tab from a portaled submenu should continue from Settings, not its parent popup.
          setOpen(false);
          triggerRef.current?.focus();
        }}
        onPointerDown={(event) => event.stopPropagation()}
        onPointerUp={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onDoubleClick={(event) => event.stopPropagation()}
      >
        {children}
        {media === "video" && <QualityMenu />}
        {media === "video" && <AudioTrackMenu />}
        <PlaybackRateMenu />
        {media === "video" && <CaptionsMenu />}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
