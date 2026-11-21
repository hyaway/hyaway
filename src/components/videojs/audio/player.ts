// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createPlayer, fullscreenFeature } from "@videojs/react";
import { audioFeatures } from "@videojs/react/audio";

export const { Player: AudioPlayer } = createPlayer({
  features: [...audioFeatures, fullscreenFeature],
});
