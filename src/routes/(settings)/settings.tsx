// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  Link,
  Outlet,
  createFileRoute,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { IconArrowLeft } from "@tabler/icons-react";
import { useEffect } from "react";
import { PageHeading } from "@/components/page-shell/page-heading";
import { Separator } from "@/components/ui-primitives/separator";
import { cn } from "@/lib/utils";
import {
  ALL_SETTINGS_NAV_ITEMS,
  SETTINGS_NAV_GROUPS,
} from "./-components/settings-nav-config";
import { SettingsSearch } from "./-components/settings-search";
import type { ComponentType } from "react";

export const Route = createFileRoute("/(settings)/settings")({
  component: SettingsComponent,
  beforeLoad: () => ({
    getTitle: () => "Settings",
  }),
});

/** Icon pair component that shows outline icon normally, filled when parent has data-active */
function NavIcon({
  icon: Icon,
  filledIcon: FilledIcon,
  className,
}: {
  icon: ComponentType<{ className?: string; stroke?: number }>;
  filledIcon: ComponentType<{ className?: string; stroke?: number }>;
  className?: string;
}) {
  return (
    <>
      <Icon
        className={cn(className, "group-data-active:hidden")}
        stroke={Icon === FilledIcon ? 1.5 : undefined}
      />
      <FilledIcon
        className={cn(className, "hidden group-data-active:block")}
        stroke={Icon === FilledIcon ? 2.25 : undefined}
      />
    </>
  );
}

function SettingsComponent() {
  const router = useRouter();
  const pathname = useRouterState({
    select: (state) =>
      state.resolvedLocation?.pathname ?? state.location.pathname,
  });
  const isHub = pathname === "/settings" || pathname === "/settings/";
  const activeCategory = ALL_SETTINGS_NAV_ITEMS.find(
    (item) => item.to === pathname,
  );

  useEffect(() => {
    for (const item of ALL_SETTINGS_NAV_ITEMS) {
      void router.preloadRoute({ to: item.to });
    }
  }, [router]);

  return (
    <div>
      <PageHeading title="Settings" />

      {/* Mobile header controls: search bar + back-to-hub link on sub-pages */}
      <div className="mb-6 flex max-w-xl flex-col gap-3 lg:hidden">
        {!isHub && (
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/settings"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-focus-ring -ms-2 inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2"
            >
              <IconArrowLeft className="size-4" aria-hidden="true" />
              All settings
            </Link>
            {activeCategory && (
              <span className="text-foreground text-sm font-medium">
                {activeCategory.name}
              </span>
            )}
          </div>
        )}
        <SettingsSearch />
      </div>

      <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        {/* Desktop sticky category rail */}
        <aside
          aria-label="Settings categories"
          className="short:top-[calc(var(--header-height-short)+1rem)] sticky top-[calc(var(--header-height)+1rem)] hidden flex-col gap-4 lg:flex"
        >
          <SettingsSearch />
          <nav className="flex flex-col gap-3">
            {SETTINGS_NAV_GROUPS.map((group, groupIndex) => (
              <div key={group.id} className="flex flex-col gap-1">
                {groupIndex > 0 && <Separator className="mb-2" />}
                {group.label && (
                  <span className="text-muted-foreground px-3 pb-1 text-sm font-medium">
                    {group.label}
                  </span>
                )}
                {group.items.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeProps={{
                      "data-active": true,
                    }}
                    className="group text-muted-foreground hover:text-foreground hover:bg-accent/40 dark:hover:bg-accent/55 data-active:bg-card data-active:text-foreground data-active:border-border/60 focus-visible:ring-focus-ring flex items-center gap-2.5 rounded-xl border border-transparent px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 data-active:font-medium dark:data-active:border-transparent"
                  >
                    <NavIcon
                      icon={item.icon}
                      filledIcon={item.filledIcon}
                      className="size-5 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.name}</span>
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <div
          key={pathname}
          className="animate-in fade-in-0 min-w-0 duration-150 motion-reduce:animate-none"
        >
          <Outlet />
        </div>
      </div>
    </div>
  );
}
