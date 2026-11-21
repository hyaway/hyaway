// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { DropdownMenuItem } from "@/components/ui-primitives/dropdown-menu";
import type { ComponentProps } from "react";

export function MenuItem(props: ComponentProps<typeof DropdownMenuItem>) {
  return <DropdownMenuItem {...props} />;
}
