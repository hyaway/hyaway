// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

"use client";

import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui-primitives/sonner";
import { Sidebar, SidebarLayout } from "@/components/ui-primitives/sidebar";
import { AppHeader } from "./app-header";
import { AppSidebar } from "./app-sidebar";
import { FloatingFooter } from "./floating-footer";
import { FloatingHeader } from "./floating-header";
import { FooterPortalProvider, FooterPortalSlot } from "./footer-portal";
import { HeaderActionsPortalProvider } from "./header-actions-portal";
import { RightSidebarProvider } from "./right-sidebar-portal";
import { RightSidebar } from "./right-sidebar";
import type * as React from "react";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarLayout>
      <a
        href="#main-content"
        className="focus:bg-primary focus:text-primary-foreground focus:ring-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-xl focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg focus:ring-2 focus:outline-none"
      >
        Skip to main content
      </a>
      {/* Full-height left sidebar (uses fixed positioning internally) */}
      <Sidebar side="left" collapsible="icon">
        <AppSidebar />
      </Sidebar>
      <RightSidebarProvider>
        <HeaderActionsPortalProvider>
          {/* Center column: header + content + floating footer - uses page scroll */}
          <div className="relative flex min-w-0 flex-1 flex-col">
            {/* Floating header - sticky with hide on scroll */}
            <FloatingHeader>
              <AppHeader />
            </FloatingHeader>

            {/* Content area - grows naturally, page scrolls */}
            <FooterPortalProvider>
              <main
                id="main-content"
                tabIndex={-1}
                className={cn(
                  "flex-1 overflow-x-clip px-4 pb-4 outline-none sm:px-6",
                )}
              >
                {children}
              </main>
              {/* Floating footer - sticky at bottom of center column */}
              <FloatingFooter className="justify-center">
                <FooterPortalSlot />
              </FloatingFooter>
            </FooterPortalProvider>
          </div>
        </HeaderActionsPortalProvider>

        {/* Full-height right sidebar - fixed position */}
        <RightSidebar />
      </RightSidebarProvider>

      {/* Global toast notifications */}
      <Toaster />
    </SidebarLayout>
  );
}
