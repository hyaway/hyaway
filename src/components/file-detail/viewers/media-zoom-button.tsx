// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect, useState } from "react";
import { useContainer } from "@videojs/react";
import { IconMultiplier1x, IconResize } from "@tabler/icons-react";
import { Button } from "@/components/videojs/video/shared/button";
import { ButtonTooltip } from "@/components/videojs/video/shared/tooltip";
import { MenuItem } from "@/components/videojs/video/shared/menu-item";

export function MediaZoomButton({
  zoomFill,
  onToggle,
  naturalWidth,
  naturalHeight,
  menuItem = false,
}: {
  zoomFill: boolean;
  onToggle: () => void;
  naturalWidth?: number;
  naturalHeight?: number;
  menuItem?: boolean;
}) {
  const container = useContainer();
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!container) return;
    const update = () => {
      const { width, height } = container.getBoundingClientRect();
      setSize((previous) =>
        previous.width === width && previous.height === height
          ? previous
          : { width, height },
      );
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(container);
    return () => observer.disconnect();
  }, [container]);
  if (
    !naturalWidth ||
    !naturalHeight ||
    naturalWidth <= 0 ||
    naturalHeight <= 0 ||
    size.width <= naturalWidth ||
    size.height <= naturalHeight
  )
    return null;
  const label = zoomFill ? "Use natural size" : "Fit to viewer";
  if (menuItem)
    return (
      <MenuItem onClick={onToggle} aria-label={label}>
        {zoomFill ? (
          <IconMultiplier1x className="size-4.5 shrink-0" aria-hidden />
        ) : (
          <IconResize className="size-4.5 shrink-0" aria-hidden />
        )}
        <span>{label}</span>
      </MenuItem>
    );
  return (
    <ButtonTooltip label={label}>
      <Button
        type="button"
        onClick={onToggle}
        aria-label={label}
        aria-pressed={zoomFill}
      >
        {zoomFill ? (
          <IconMultiplier1x className="size-media-icon" aria-hidden />
        ) : (
          <IconResize className="size-media-icon" aria-hidden />
        )}
      </Button>
    </ButtonTooltip>
  );
}
