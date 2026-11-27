// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext } from "react";
import type { VariantProps } from "class-variance-authority";
import type { toggleVariants } from "@/components/ui-primitives/toggle";

export const ToggleGroupContext = createContext<
  VariantProps<typeof toggleVariants> & {
    spacing?: number;
    orientation?: "horizontal" | "vertical";
  }
>({
  size: "default",
  variant: "default",
  spacing: 0,
  orientation: "horizontal",
});
