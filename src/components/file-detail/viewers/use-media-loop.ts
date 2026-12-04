// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useCallback, useState } from "react";
import { useMediaStartLooped } from "@/stores/file-viewer-settings-store";

export function useMediaLoop(fileId: number) {
  const mediaStartLooped = useMediaStartLooped();
  const [state, setState] = useState(() => ({
    fileId,
    loop: mediaStartLooped,
  }));

  if (state.fileId !== fileId) {
    setState({ fileId, loop: mediaStartLooped });
  }

  const loop = state.fileId === fileId ? state.loop : mediaStartLooped;

  const toggleLoop = useCallback(() => {
    setState((prev) => ({
      fileId,
      loop: !(prev.fileId === fileId ? prev.loop : mediaStartLooped),
    }));
  }, [fileId, mediaStartLooped]);

  return { loop, toggleLoop };
}
