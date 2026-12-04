// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconRepeat, IconRepeatOff } from "@tabler/icons-react";
import { MenuItem } from "@/components/videojs/video/shared/menu-item";

export function MediaLoopMenuItem({
  loop,
  onToggle,
}: {
  loop: boolean;
  onToggle: () => void;
}) {
  const label = loop ? "Disable loop" : "Enable loop";
  return (
    <MenuItem onClick={onToggle} aria-label={label}>
      {loop ? (
        <IconRepeatOff className="size-4.5 shrink-0" aria-hidden />
      ) : (
        <IconRepeat className="size-4.5 shrink-0" aria-hidden />
      )}
      <span>{label}</span>
    </MenuItem>
  );
}
