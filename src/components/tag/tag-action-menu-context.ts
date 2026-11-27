// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext } from "react";
import type { DropdownMenuHandle } from "@/components/ui-primitives/dropdown-menu";

export interface TagActionMenuPayload {
  tag: string;
}

export interface TagActionMenuContextValue {
  menuHandle: DropdownMenuHandle<TagActionMenuPayload>;
}

export const TagActionMenuContext =
  createContext<TagActionMenuContextValue | null>(null);
