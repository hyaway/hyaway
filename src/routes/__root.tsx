// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Suspense, lazy, useEffect } from "react";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
} from "@tanstack/react-router";

import { AppShell } from "@/components/app-shell/app-shell";
import { PinLockScreen } from "@/components/app-shell/pin-lock-screen";
import { GlobalTouchCountProvider } from "@/lib/global-touch-count";
import {
  useApplyTheme,
  useSystemThemeListener,
  useThemeHydrated,
} from "@/stores/theme-store";
import { useAutoLock, useShouldShowLockScreen } from "@/stores/pin-lock-store";
import type { QueryClient } from "@tanstack/react-query";

export interface MyRouterContext {
  queryClient: QueryClient;
  getTitle?: () => string;
  getMobileTitle?: () => string;
  /** If true, the back button uses browser history instead of parent route navigation */
  useHistoryBack?: boolean;
}

const AppDevtools = import.meta.env.DEV
  ? lazy(async () => {
      const [devtools, routerDevtools, queryDevtools] = await Promise.all([
        import("@tanstack/react-devtools"),
        import("@tanstack/react-router-devtools"),
        import("@/integrations/tanstack-query/devtools"),
      ]);

      return {
        default: function AppDevtoolsPanel() {
          return (
            <devtools.TanStackDevtools
              config={{
                position: "bottom-right",
              }}
              plugins={[
                {
                  name: "Tanstack Router",
                  render: (_element, { devtoolsOpen }) => (
                    <>
                      {devtoolsOpen && (
                        <routerDevtools.TanStackRouterDevtoolsPanel />
                      )}
                    </>
                  ),
                },
                queryDevtools.default,
              ]}
            />
          );
        },
      };
    })
  : null;

const IDLE_PRELOAD_ROUTES = [
  "/pages",
  "/search",
  "/random-inbox",
  "/review",
  "/recently-inboxed",
] as const;

function RootComponent() {
  const router = useRouter();
  const hasHydrated = useThemeHydrated();
  useApplyTheme();
  useSystemThemeListener();
  useAutoLock();

  const isLocked = useShouldShowLockScreen();

  useEffect(() => {
    if (!hasHydrated || isLocked) return;
    const id = window.requestIdleCallback(() => {
      for (const to of IDLE_PRELOAD_ROUTES) {
        void router.preloadRoute({ to });
      }
    });
    return () => window.cancelIdleCallback(id);
  }, [hasHydrated, isLocked, router]);

  // Block render until theme is hydrated to prevent flash
  if (!hasHydrated) {
    return null;
  }

  if (isLocked) {
    return <PinLockScreen />;
  }

  return (
    <GlobalTouchCountProvider>
      <AppShell>
        <Outlet />
      </AppShell>
      {AppDevtools && (
        <Suspense fallback={null}>
          <AppDevtools />
        </Suspense>
      )}
    </GlobalTouchCountProvider>
  );
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  component: RootComponent,
});
