// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useEffect } from "react";
import { selectControls, usePlayer } from "@videojs/react";
import { ButtonTooltip } from "@/components/videojs/video/shared/tooltip";
import type { ReactElement } from "react";

export function FileQuickActionsPlayerTooltip({
  menuOpen,
  children,
}: {
  menuOpen: boolean;
  children: ReactElement;
}) {
  const controls = usePlayer(selectControls);
  const requestControlsLock = controls?.requestControlsLock;
  useEffect(() => {
    if (!menuOpen || !requestControlsLock) return;
    return requestControlsLock();
  }, [menuOpen, requestControlsLock]);

  return (
    <ButtonTooltip label="Quick actions" disabled={menuOpen}>
      {children}
    </ButtonTooltip>
  );
}
