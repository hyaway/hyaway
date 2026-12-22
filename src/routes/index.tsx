// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  IconAlbum,
  IconArchive,
  IconArrowsShuffle,
  IconBook,
  IconBrandGithub,
  IconBrandX,
  IconCalendarStats,
  IconCards,
  IconChartArea,
  IconClock,
  IconDevices,
  IconExternalLink,
  IconEye,
  IconHandMove,
  IconLayoutDashboard,
  IconLayoutGrid,
  IconLock,
  IconMail,
  IconPalette,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";
import { Heading, Subheading } from "@/components/ui-primitives/heading";
import { Button, LinkButton } from "@/components/ui-primitives/button";
import { Separator } from "@/components/ui-primitives/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui-primitives/tooltip";
import { useIsApiConfigured } from "@/integrations/hydrus-api/hydrus-config-store";
import { usePermissions } from "@/integrations/hydrus-api/queries/permissions";
import { Permission } from "@/integrations/hydrus-api/models";
import { PERMISSION_LABELS } from "@/integrations/hydrus-api/permissions";
import { useMediaQuery } from "@/hooks/use-media-query";
import { observeAppUpdates } from "@/lib/observe-app-updates";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

// Feature item for marketing section
interface FeatureItem {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const FEATURES: Array<FeatureItem> = [
  {
    title: "Review your files",
    description:
      "Process your inbox quickly with swipes or hotkeys. Instant commits with undo.",
    icon: IconHandMove,
  },
  {
    title: "Browse remotely",
    description:
      "Access your open Hydrus pages from any device. Works over LAN or internet.",
    icon: IconDevices,
  },
  {
    title: "Shortcuts",
    description:
      "Quick access to your most viewed, longest viewed, and recently inboxed files.",
    icon: IconAlbum,
  },
  {
    title: "Customize the UI",
    description: "Configure layouts, thumbnail sizes, and themes.",
    icon: IconPalette,
  },
];

// Navigation item definition
interface NavItem {
  title: string;
  description: string;
  to:
    | "/"
    | "/pages"
    | "/search"
    | "/random-inbox"
    | "/review"
    | "/recently-inboxed"
    | "/recently-archived"
    | "/recently-trashed"
    | "/history"
    | "/remote-history"
    | "/most-viewed"
    | "/longest-viewed"
    | "/settings"
    | "/settings/connection";
  icon: React.ComponentType<{ className?: string }>;
  requiredPermissions?: Array<Permission>;
}

interface NavGroup {
  title: string;
  items: Array<NavItem>;
}

const NAV_GROUPS: Array<NavGroup> = [
  {
    title: "Browse",
    items: [
      {
        title: "Pages",
        description: "See media pages currently open in your Hydrus client",
        to: "/pages",
        icon: IconLayoutGrid,
        requiredPermissions: [
          Permission.SEARCH_FOR_AND_FETCH_FILES,
          Permission.MANAGE_PAGES,
        ],
      },
      {
        title: "Search",
        description: "Search your library with tags and system predicates",
        to: "/search",
        icon: IconSearch,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Random inbox",
        description: "Find something new by shuffling through your inbox",
        to: "/random-inbox",
        icon: IconArrowsShuffle,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Review queue",
        description:
          "Archive or trash files with quick gestures or keyboard shortcuts",
        to: "/review",
        icon: IconCards,
        requiredPermissions: [
          Permission.SEARCH_FOR_AND_FETCH_FILES,
          Permission.IMPORT_AND_DELETE_FILES,
        ],
      },
    ],
  },
  {
    title: "Recent Activity",
    items: [
      {
        title: "Recently inboxed",
        description: "View the latest additions to your library",
        to: "/recently-inboxed",
        icon: IconMail,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Recently archived",
        description: "See what you've recently archived",
        to: "/recently-archived",
        icon: IconArchive,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Recently trashed",
        description: "Take one last look at files you've trashed",
        to: "/recently-trashed",
        icon: IconTrash,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
    ],
  },
  {
    title: "Statistics",
    items: [
      {
        title: "Watch history",
        description: "See what you've been looking at in this browser",
        to: "/history",
        icon: IconEye,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Remote history",
        description: "Files you viewed recently in your Hydrus client",
        to: "/remote-history",
        icon: IconCalendarStats,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Most viewed",
        description: "Your most frequently viewed files",
        to: "/most-viewed",
        icon: IconChartArea,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
      {
        title: "Longest viewed",
        description: "The files you've spent the most time with",
        to: "/longest-viewed",
        icon: IconClock,
        requiredPermissions: [Permission.SEARCH_FOR_AND_FETCH_FILES],
      },
    ],
  },
  {
    title: "Settings",
    items: [
      {
        title: "Connection",
        description: "Connect hyAway to your Hydrus client",
        to: "/settings/connection",
        icon: IconLock,
      },
      {
        title: "All settings",
        description: "Theme, gallery, viewer, search, and review settings",
        to: "/settings",
        icon: IconLayoutDashboard,
      },
    ],
  },
];

function LandingPage() {
  const isConfigured = useIsApiConfigured();

  return (
    <div className="flex flex-col gap-12">
      {isConfigured ? <WelcomeHeader /> : <MarketingHeader />}
      <ShortcutsGrid />
      <AboutSection />
    </div>
  );
}

function WelcomeHeader() {
  return (
    <header className="flex flex-col gap-2">
      <Heading level={1} className="text-3xl font-bold">
        Welcome back
      </Heading>
      <p className="text-muted-foreground text-lg">
        What would you like to do?
      </p>
    </header>
  );
}

function MarketingHeader() {
  const [showMedia, setShowMedia] = useState(false);
  const prefersReducedMotion = useMediaQuery(
    "(prefers-reduced-motion: reduce)",
  );

  useEffect(() => {
    // Defer media loading until after page is interactive.
    // requestIdleCallback polyfill is loaded in main.tsx for Safari support.
    const id = requestIdleCallback(() => setShowMedia(true), { timeout: 2000 });
    return () => cancelIdleCallback(id);
  }, []);

  return (
    <section className="flex flex-col gap-8">
      <header className="relative flex flex-col gap-6 rounded-xl border p-6 sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-xl"
        >
          {showMedia &&
            (prefersReducedMotion ? (
              <img
                src="/header-poster.jpg"
                alt=""
                className="animate-in fade-in absolute inset-0 size-full object-cover object-bottom duration-3000"
              />
            ) : (
              <video
                autoPlay
                loop
                muted
                playsInline
                disablePictureInPicture
                disableRemotePlayback
                poster="/header-poster.jpg"
                className="animate-in fade-in absolute inset-0 size-full object-cover object-bottom duration-3000"
              >
                {/* AV1 in WebM - best quality/size, Chrome/Firefox/Edge */}
                <source src="/header.webm" type="video/webm; codecs=av01" />
                {/* H.264 in MP4 - Safari and older browsers fallback */}
                <source src="/header.mp4" type="video/mp4" />
              </video>
            ))}
          <div className="from-background to-background/80 absolute inset-0 bg-linear-to-r" />
        </div>
        <div className="flex flex-col gap-3">
          <Heading
            level={1}
            className="bg-background w-fit px-2 text-3xl font-bold sm:text-4xl"
          >
            hyAway
          </Heading>
          <Subheading
            level={2}
            className="text-muted-foreground bg-background w-fit px-2 text-lg sm:text-xl"
          >
            Browse and review your{" "}
            <a
              href="https://hydrusnetwork.github.io/hydrus/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline-offset-4 hover:underline"
            >
              hydrus network
            </a>{" "}
            files while you're away.
          </Subheading>
        </div>
        <div className="flex flex-wrap gap-3">
          <LinkButton to="/settings/connection" size="lg">
            Get started
          </LinkButton>
          <a
            href="https://docs.hyaway.com/getting-started"
            target="_blank"
            rel="noopener noreferrer"
            className="border-border bg-input/30 hover:bg-input/50 hover:text-foreground inline-flex h-12 items-center justify-center gap-2 rounded-4xl border px-5 text-sm font-medium transition-all"
          >
            Need help?
            <IconExternalLink className="size-4" />
          </a>
        </div>
      </header>
      <FeaturesGrid />
    </section>
  );
}

function FeaturesGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {FEATURES.map((feature) => (
        <FeatureCard key={feature.title} feature={feature} />
      ))}
    </div>
  );
}

function FeatureCard({ feature }: { feature: FeatureItem }) {
  const Icon = feature.icon;
  return (
    <article className="flex flex-col gap-2 p-3">
      <div className="bg-primary flex size-8 shrink-0 items-center justify-center rounded-lg">
        <Icon className="text-primary-foreground size-6" />
      </div>
      <div className="flex flex-col gap-1">
        <Heading level={3} className="text-sm font-medium">
          {feature.title}
        </Heading>
        <p className="text-muted-foreground text-sm">{feature.description}</p>
      </div>
    </article>
  );
}

function ShortcutsGrid() {
  const { hasPermission, isFetched } = usePermissions();
  const isConfigured = useIsApiConfigured();

  return (
    <div className="flex flex-col gap-8">
      {NAV_GROUPS.map((group) => (
        <section key={group.title} className="flex flex-col gap-4">
          <Heading level={2} className="text-xl font-semibold">
            {group.title}
          </Heading>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {group.items.map((item) => (
              <ShortcutCard
                key={item.to}
                item={item}
                isConfigured={isConfigured}
                permissionsFetched={isFetched}
                hasPermission={hasPermission}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

interface ShortcutCardProps {
  item: NavItem;
  isConfigured: boolean;
  permissionsFetched: boolean;
  hasPermission: (permission: Permission) => boolean;
}

function ShortcutCard({
  item,
  isConfigured,
  permissionsFetched,
  hasPermission,
}: ShortcutCardProps) {
  const Icon = item.icon;
  const requiresPermissions = (item.requiredPermissions ?? []).length > 0;

  // Check permissions
  const missingPermissions = (item.requiredPermissions ?? []).filter(
    (p) => !hasPermission(p),
  );
  // Items without required permissions (like Settings) are never muted
  const isMuted =
    requiresPermissions &&
    (!isConfigured || (permissionsFetched && missingPermissions.length > 0));

  const card = (
    <Link
      to={item.to}
      className={cn(
        "bg-card border-border/60 hover:border-ring/40 hover:bg-accent/40 dark:hover:bg-accent/55 flex h-full items-start gap-4 rounded-2xl border p-4 transition-colors dark:border-transparent dark:hover:border-transparent",
        isMuted && "opacity-50",
      )}
    >
      <div className="bg-primary flex size-12 shrink-0 items-center justify-center rounded-xl">
        <Icon className="text-primary-foreground size-6" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">{item.title}</span>
        <p className="text-muted-foreground text-sm">{item.description}</p>
      </div>
    </Link>
  );

  // Show tooltip for unconfigured state (only for items that require permissions)
  if (!isConfigured && requiresPermissions) {
    return (
      <Tooltip>
        <TooltipTrigger className="text-left">{card}</TooltipTrigger>
        <TooltipContent>Configure connection first</TooltipContent>
      </Tooltip>
    );
  }

  // Show tooltip for missing permissions (only if configured)
  if (missingPermissions.length > 0) {
    const tooltipText = missingPermissions
      .map((p) => PERMISSION_LABELS[p])
      .join(", ");

    return (
      <Tooltip>
        <TooltipTrigger className="text-left">{card}</TooltipTrigger>
        <TooltipContent>Missing: {tooltipText}</TooltipContent>
      </Tooltip>
    );
  }

  return card;
}

function AboutSection() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const controller = new AbortController();
    observeAppUpdates(controller.signal, (_, available) =>
      setUpdateAvailable(available),
    );
    return () => controller.abort();
  }, []);

  return (
    <footer className="flex flex-col gap-4">
      <Separator />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <Heading level={2} className="text-base font-medium">
              About hyAway
            </Heading>
            <span className="text-muted-foreground text-sm tabular-nums">
              {import.meta.env.APP_VERSION}
              {updateAvailable && (
                <>
                  {" "}
                  <Link
                    to="/settings"
                    hash="updates"
                    className="text-link whitespace-nowrap underline-offset-4 hover:underline"
                  >
                    (update available)
                  </Link>
                </>
              )}
            </span>
          </div>
          <p className="text-muted-foreground text-sm">
            A modern web interface for{" "}
            <a
              href="https://hydrusnetwork.github.io/hydrus/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline-offset-4 hover:underline"
            >
              hydrus network
            </a>
            .
          </p>
          <p className="text-muted-foreground text-sm">
            <a
              href="/LICENSE.txt"
              className="text-link underline-offset-4 hover:underline"
            >
              License
            </a>
            {" · "}
            <a
              href="/NOTICE.txt"
              className="text-link underline-offset-4 hover:underline"
            >
              Notice
            </a>
            {" · "}
            <a
              href="https://docs.hyaway.com/changelog"
              target="_blank"
              rel="noopener noreferrer"
              className="text-link underline-offset-4 hover:underline"
            >
              Changelog
            </a>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href="https://docs.hyaway.com"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <IconBook className="size-4" />
            Docs
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href="https://github.com/hyaway/hyaway"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <IconBrandGithub className="size-4" />
            GitHub
          </Button>
          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={
              <a
                href="https://x.com/hyAway_dev"
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            <IconBrandX className="size-4" />
          </Button>
        </div>
      </div>
    </footer>
  );
}
