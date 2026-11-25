// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  AirPlayButton as AirPlayButtonPrimitive,
  CastButton as CastButtonPrimitive,
  FullscreenButton as FullscreenButtonPrimitive,
  PiPButton as PiPButtonPrimitive,
} from "@videojs/react";
import {
  IconDeviceTvFilled as AirPlayEnterIcon,
  IconDeviceTvOff as AirPlayExitIcon,
  IconCast as CastEnterIconPrimitive,
  IconCastOff as CastExitIconPrimitive,
  IconMaximize as FullscreenEnterIconPrimitive,
  IconMinimize as FullscreenExitIconPrimitive,
  IconPictureInPictureFilled as PipEnterIconPrimitive,
  IconPictureInPictureOff as PipExitIconPrimitive,
} from "@tabler/icons-react";

import { cn } from "@/lib/resolve-class-name";

import { AirPlayButton } from "./airplay-button";
import { Button } from "./button";
import { ButtonTooltip } from "./tooltip";
import { MenuItem } from "./menu-item";
import type { ComponentProps, ReactNode } from "react";

// Leave the roving tab stop and keyboard activation to the enclosing Base UI menu.
function renderMenuButton({
  tabIndex: _tabIndex,
  onKeyDown: _onKeyDown,
  onKeyUp: _onKeyUp,
  ...props
}: ComponentProps<"button">) {
  return <button {...props} role="menuitem" />;
}

export function ScreenMenuItems({
  fullscreenButton,
}: { fullscreenButton?: ReactNode } = {}) {
  return (
    <>
      <AirPlayButtonPrimitive
        render={(props, state) => (
          <MenuItem
            nativeButton
            render={renderMenuButton(props)}
            aria-label={props["aria-label"]}
            disabled={state.disabled}
          >
            {state.state === "connected" ? (
              <AirPlayExitIcon className="size-4.5 shrink-0" aria-hidden />
            ) : (
              <AirPlayEnterIcon className="size-4.5 shrink-0" aria-hidden />
            )}
            <span>{props["aria-label"]}</span>
          </MenuItem>
        )}
      />
      <CastButtonPrimitive
        render={(props, state) => (
          <MenuItem
            className="w-full"
            nativeButton
            render={renderMenuButton(props)}
            aria-label={props["aria-label"]}
            disabled={state.disabled}
          >
            {state.connection === "connected" ? (
              <CastExitIconPrimitive
                className="size-4.5 shrink-0"
                aria-hidden
              />
            ) : (
              <CastEnterIconPrimitive
                className="size-4.5 shrink-0"
                aria-hidden
              />
            )}
            <span>{props["aria-label"]}</span>
          </MenuItem>
        )}
      />
      <PiPButtonPrimitive
        render={(props, state) => (
          <MenuItem
            nativeButton
            render={renderMenuButton(props)}
            aria-label={props["aria-label"]}
            disabled={state.disabled}
          >
            {state.pip ? (
              <PipExitIconPrimitive className="size-4.5 shrink-0" aria-hidden />
            ) : (
              <PipEnterIconPrimitive
                className="size-4.5 shrink-0"
                aria-hidden
              />
            )}
            <span>{props["aria-label"]}</span>
          </MenuItem>
        )}
      />
      {fullscreenButton ?? <FullscreenMenuItem />}
    </>
  );
}

export function FullscreenMenuItem() {
  return (
    <FullscreenButtonPrimitive
      render={(props, state) => (
        <MenuItem
          nativeButton
          render={renderMenuButton(props)}
          aria-label={props["aria-label"]}
          disabled={state.disabled}
        >
          {state.fullscreen ? (
            <FullscreenExitIconPrimitive
              className="size-4.5 shrink-0"
              aria-hidden
            />
          ) : (
            <FullscreenEnterIconPrimitive
              className="size-4.5 shrink-0"
              aria-hidden
            />
          )}
          <span>{props["aria-label"]}</span>
        </MenuItem>
      )}
    />
  );
}

function CastButton() {
  return (
    <ButtonTooltip popupClassName={"[--media-tooltip-side-offset:8px]!"}>
      <CastButtonPrimitive render={<Button />} className={"group/cast"}>
        <CastEnterIconPrimitive
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "group-data-[cast-state=connected]/cast:hidden",
          )}
        />
        <CastExitIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "hidden group-data-[cast-state=connected]/cast:block",
          )}
        />
      </CastButtonPrimitive>
    </ButtonTooltip>
  );
}

function PiPButton() {
  return (
    <ButtonTooltip popupClassName={"[--media-tooltip-side-offset:8px]!"}>
      <PiPButtonPrimitive render={<Button />} className={"group/pip"}>
        <PipEnterIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "group-data-pip/pip:hidden",
          )}
        />
        <PipExitIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "hidden group-data-pip/pip:block",
          )}
        />
      </PiPButtonPrimitive>
    </ButtonTooltip>
  );
}

export function FullscreenButton() {
  return (
    <ButtonTooltip popupClassName={"[--media-tooltip-side-offset:8px]!"}>
      <FullscreenButtonPrimitive
        render={<Button />}
        className={"group/fullscreen"}
      >
        <FullscreenEnterIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "hidden group-not-data-fullscreen/fullscreen:block",
          )}
        />
        <FullscreenExitIconPrimitive
          aria-hidden
          className={cn(
            "col-start-1 row-start-1 size-4.5",
            "hidden group-data-fullscreen/fullscreen:block",
          )}
        />
      </FullscreenButtonPrimitive>
    </ButtonTooltip>
  );
}

export function ScreenControls({
  fullscreenButton,
}: { fullscreenButton?: ReactNode } = {}) {
  return (
    <>
      <AirPlayButton popupClassName={"[--media-tooltip-side-offset:8px]!"} />
      <CastButton />
      <PiPButton />
      {fullscreenButton ?? <FullscreenButton />}
    </>
  );
}
