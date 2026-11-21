// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Tooltip, useMediaState } from "@vidstack/react";
import { IconMultiplier1x, IconResize } from "@tabler/icons-react";
import { TouchTarget } from "@/components/ui-primitives/touch-target";

interface VidstackZoomButtonProps {
  zoomFill: boolean;
  onToggle: () => void;
  menuItem?: boolean;
  naturalWidth?: number;
  naturalHeight?: number;
}

/** Toggle between natural size (no upscaling) and fitting to the viewer. */
export function VidstackZoomButton({
  zoomFill,
  onToggle,
  menuItem = false,
  naturalWidth,
  naturalHeight,
}: VidstackZoomButtonProps) {
  const viewerWidth = useMediaState("width");
  const viewerHeight = useMediaState("height");
  const canUpscale =
    naturalWidth !== undefined &&
    naturalHeight !== undefined &&
    naturalWidth > 0 &&
    naturalHeight > 0 &&
    viewerWidth > naturalWidth &&
    viewerHeight > naturalHeight;
  if (!canUpscale) return null;

  const label = zoomFill ? "Use natural size" : "Fit to viewer";
  const button = (
    <button
      className={menuItem ? "vds-menu-item" : "vds-button"}
      onPointerUp={(event) => {
        if (event.button === 0 && !event.defaultPrevented) onToggle();
      }}
      onClick={(event) => {
        // Pointer activation uses pointerup; retain keyboard and assistive clicks.
        if (event.detail === 0) onToggle();
      }}
      aria-label={label}
      aria-pressed={zoomFill}
      type="button"
    >
      <TouchTarget>
        {zoomFill ? (
          <IconMultiplier1x
            className={menuItem ? "vds-icon" : "size-6.5"}
            aria-hidden
          />
        ) : (
          <IconResize
            className={menuItem ? "vds-icon" : "size-6.5"}
            aria-hidden
          />
        )}
      </TouchTarget>
      {menuItem && <span className="vds-menu-item-label">{label}</span>}
    </button>
  );
  if (menuItem) return button;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{button}</Tooltip.Trigger>
      <Tooltip.Content className="vds-tooltip-content" placement="top">
        {label}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}
