// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

"use client";

import { Sidebar, SidebarContent } from "@/components/ui-primitives/sidebar";
import { cn } from "@/lib/utils";
import {
  RightSidebarSlot,
  useRightSidebarHasContent,
} from "./right-sidebar-portal";
import type * as React from "react";

export function RightSidebar({
  className,
  ...props
}: React.ComponentProps<typeof Sidebar>) {
  const hasContent = useRightSidebarHasContent();

  if (!hasContent) {
    return null;
  }

  return (
    <Sidebar
      side="right"
      collapsible="offcanvas"
      className={cn(className)}
      {...props}
    >
      <SidebarContent>
        <RightSidebarSlot className="flex h-full flex-col" />
      </SidebarContent>
    </Sidebar>
  );
}
