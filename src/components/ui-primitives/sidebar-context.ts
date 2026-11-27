// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { createContext } from "react";
import type { SidebarSide } from "@/stores/sidebar-store";

export type SidebarContextProps = {
  side: SidebarSide;
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

export const SidebarContext = createContext<SidebarContextProps | null>(null);
