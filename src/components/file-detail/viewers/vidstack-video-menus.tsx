// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  AirPlayButton,
  FullscreenButton,
  GoogleCastButton,
  Menu,
  PIPButton,
  useMediaState,
} from "@vidstack/react";
import {
  DefaultMenuButton,
  useDefaultLayoutContext,
} from "@vidstack/react/player/layouts/default";
import {
  IconCast,
  IconDeviceTv,
  IconMaximize,
  IconPictureInPicture,
} from "@tabler/icons-react";

export function VidstackVideoMenus() {
  const { isSmallLayout } = useDefaultLayoutContext();
  const fullscreen = useMediaState("fullscreen");
  const pip = useMediaState("pictureInPicture");
  const canPip = useMediaState("canPictureInPicture");
  const canAirPlay = useMediaState("canAirPlay");
  const canCast = useMediaState("canGoogleCast");
  const fullscreenLabel = fullscreen ? "Exit fullscreen" : "Enter fullscreen";
  const pipLabel = pip ? "Exit picture-in-picture" : "Enter picture-in-picture";
  return (
    <>
      {isSmallLayout && (
        <>
          <Menu.Root>
            <DefaultMenuButton label="Sizing" Icon={IconMaximize} />
            <Menu.Items className="vds-menu-items hyaway-video-menu-items">
              <FullscreenButton
                className="vds-menu-item"
                aria-label={fullscreenLabel}
              >
                <IconMaximize className="vds-icon" aria-hidden />
                <span className="vds-menu-item-label">{fullscreenLabel}</span>
              </FullscreenButton>
              {canPip && (
                <PIPButton className="vds-menu-item" aria-label={pipLabel}>
                  <IconPictureInPicture className="vds-icon" aria-hidden />
                  <span className="vds-menu-item-label">{pipLabel}</span>
                </PIPButton>
              )}
            </Menu.Items>
          </Menu.Root>
        </>
      )}
      {(canAirPlay || canCast) && (
        <Menu.Root>
          <DefaultMenuButton label="Casting" Icon={IconCast} />
          <Menu.Items className="vds-menu-items hyaway-video-menu-items">
            {canAirPlay && (
              <AirPlayButton className="vds-menu-item">
                <IconDeviceTv className="vds-icon" aria-hidden />
                <span className="vds-menu-item-label">AirPlay</span>
              </AirPlayButton>
            )}
            {canCast && (
              <GoogleCastButton className="vds-menu-item">
                <IconCast className="vds-icon" aria-hidden />
                <span className="vds-menu-item-label">Google Cast</span>
              </GoogleCastButton>
            )}
          </Menu.Items>
        </Menu.Root>
      )}
    </>
  );
}
