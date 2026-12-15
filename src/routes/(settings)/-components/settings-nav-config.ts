// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  IconAlbum,
  IconAlbumFilled,
  IconCards,
  IconCardsFilled,
  IconDialpad,
  IconDialpadFilled,
  IconLayoutDashboard,
  IconLayoutDashboardFilled,
  IconLayoutGrid,
  IconLayoutGridFilled,
  IconLock,
  IconLockFilled,
  IconPhoto,
  IconPhotoFilled,
  IconSearch,
} from "@tabler/icons-react";
import type { ComponentType } from "react";

export type SettingsRoutePath =
  | "/settings"
  | "/settings/connection"
  | "/settings/gallery"
  | "/settings/pages"
  | "/settings/files"
  | "/settings/search"
  | "/settings/review"
  | "/settings/special-pages"
  | "/settings/pin";

export interface SettingsNavItem {
  name: string;
  description: string;
  to: SettingsRoutePath;
  icon: ComponentType<{ className?: string; stroke?: number }>;
  filledIcon: ComponentType<{ className?: string; stroke?: number }>;
}

export interface SettingsNavGroup {
  id: string;
  label?: string;
  items: Array<SettingsNavItem>;
}

export const SETTINGS_NAV_GROUPS: Array<SettingsNavGroup> = [
  {
    id: "connection",
    items: [
      {
        name: "Connection",
        description: "API endpoint, access key, and session key",
        to: "/settings/connection",
        icon: IconLock,
        filledIcon: IconLockFilled,
      },
    ],
  },
  {
    id: "features",
    label: "Preferences",
    items: [
      {
        name: "Gallery",
        description: "Thumbnail gallery, metadata loading, and tags sidebar",
        to: "/settings/gallery",
        icon: IconLayoutDashboard,
        filledIcon: IconLayoutDashboardFilled,
      },
      {
        name: "Pages",
        description: "Pages display, pages URLs, and last opened page",
        to: "/settings/pages",
        icon: IconLayoutGrid,
        filledIcon: IconLayoutGridFilled,
      },
      {
        name: "Files",
        description: "Media viewer, file details, quick actions, and ratings",
        to: "/settings/files",
        icon: IconPhoto,
        filledIcon: IconPhotoFilled,
      },
      {
        name: "Search",
        description: "Search behavior and saved searches",
        to: "/settings/search",
        icon: IconSearch,
        filledIcon: IconSearch,
      },
      {
        name: "Review",
        description: "Review queue and review controls",
        to: "/settings/review",
        icon: IconCards,
        filledIcon: IconCardsFilled,
      },
      {
        name: "Special pages",
        description: "Watch history, page limits, and scratchpad",
        to: "/settings/special-pages",
        icon: IconAlbum,
        filledIcon: IconAlbumFilled,
      },
    ],
  },
  {
    id: "security",
    items: [
      {
        name: "PIN",
        description: "PIN lock and auto-lock timeout",
        to: "/settings/pin",
        icon: IconDialpad,
        filledIcon: IconDialpadFilled,
      },
    ],
  },
];

export const ALL_SETTINGS_NAV_ITEMS: Array<SettingsNavItem> =
  SETTINGS_NAV_GROUPS.flatMap((group) => group.items);

export interface SettingsSearchEntry {
  id: string;
  title: string;
  description: string;
  category: string;
  to: SettingsRoutePath;
  keywords: Array<string>;
}

export const SETTINGS_SEARCH_ENTRIES: Array<SettingsSearchEntry> = [
  // Connection
  {
    id: "api-endpoint",
    title: "API endpoint",
    description:
      "Set your local Hydrus Client API address or remote URL.",
    category: "Connection",
    to: "/settings/connection",
    keywords: ["url", "host", "server", "hydrus", "port", "tailscale"],
  },
  {
    id: "access-key",
    title: "Access key",
    description:
      "Request a new key from Hydrus, or paste an existing 64-character access key.",
    category: "Connection",
    to: "/settings/connection",
    keywords: ["token", "auth", "permissions", "login"],
  },
  {
    id: "session-key",
    title: "Session key",
    description:
      "Session key should refresh automatically, but you can do so here if needed.",
    category: "Connection",
    to: "/settings/connection",
    keywords: ["token", "session", "auth"],
  },
  {
    id: "reset-connection",
    title: "Reset connection settings",
    description:
      "Clear your Hydrus API values, or disconnect and remove locally saved connection data.",
    category: "Connection",
    to: "/settings/connection",
    keywords: ["disconnect", "logout", "clear", "credentials"],
  },

  // Settings hub
  {
    id: "theme",
    title: "Theme",
    description: "Choose light, dark, or system color scheme.",
    category: "Settings",
    to: "/settings",
    keywords: ["dark mode", "light mode", "color", "system", "appearance"],
  },

  // Gallery
  {
    id: "thumbnail-gallery",
    title: "Thumbnail gallery",
    description:
      "Configure the gallery layout, thumbnails, and their interactions.",
    category: "Gallery",
    to: "/settings/gallery",
    keywords: [
      "lanes",
      "columns",
      "grid",
      "masonry",
      "blurhash",
      "hover",
      "tap",
      "click",
    ],
  },
  {
    id: "tags-sidebar",
    title: "Tags sidebar",
    description: "Configure gallery tags sidebar sorting and display.",
    category: "Gallery",
    to: "/settings/gallery",
    keywords: ["tag", "sort", "namespace", "counts", "sidebar"],
  },
  {
    id: "metadata-cache",
    title: "Metadata loading",
    description:
      "Configure how gallery file metadata is fetched after search results or page media IDs are loaded.",
    category: "Gallery",
    to: "/settings/gallery",
    keywords: ["cache", "metadata", "batch", "fetch", "gallery"],
  },

  // Pages
  {
    id: "pages-display",
    title: "Pages",
    description:
      "Configure Hydrus page shortcuts, grid display, and URL format.",
    category: "Pages",
    to: "/settings/pages",
    keywords: ["hydrus pages", "slug", "friendly urls", "latest opened"],
  },

  // Files
  {
    id: "media-viewer",
    title: "Media viewer",
    description: "Configure how the file viewer is displayed.",
    category: "Files",
    to: "/settings/files",
    keywords: [
      "image",
      "video",
      "audio",
      "autoplay",
      "loop",
      "sound",
      "checkerboard",
      "zoom",
      "expanded",
    ],
  },
  {
    id: "file-detail",
    title: "File details",
    description:
      "Configure how file metadata, details, and tags are displayed.",
    category: "Files",
    to: "/settings/files",
    keywords: ["notes", "urls", "statistics", "info", "tags"],
  },
  {
    id: "quick-actions",
    title: "Quick actions",
    description: "Choose quick actions shared across file views.",
    category: "Files",
    to: "/settings/files",
    keywords: ["archive", "trash", "buttons", "toolbar", "actions"],
  },
  {
    id: "ratings",
    title: "Ratings",
    description:
      "Configure which ratings appear in overlays and review mode.",
    category: "Files",
    to: "/settings/files",
    keywords: ["stars", "like", "dislike", "inc/dec", "overlay", "badges"],
  },

  // Search
  {
    id: "search-appearance",
    title: "Search behavior",
    description: "Configure search page display and interaction defaults.",
    category: "Search",
    to: "/settings/search",
    keywords: ["instant", "sort", "query", "tags", "appearance"],
  },
  {
    id: "saved-searches",
    title: "Saved searches",
    description: "Configure query defaults and saved search data.",
    category: "Search",
    to: "/settings/search",
    keywords: ["default query", "retention", "history", "hydrus page"],
  },

  // Review
  {
    id: "review-queue",
    title: "Review queue",
    description: "Manage the review queue for batch archive/trash decisions.",
    category: "Review",
    to: "/settings/review",
    keywords: ["queue", "clear", "inbox", "files"],
  },
  {
    id: "review-controls",
    title: "Review controls",
    description: "Configure how you interact with files during review mode.",
    category: "Review",
    to: "/settings/review",
    keywords: [
      "swipe",
      "threshold",
      "gestures",
      "hotkeys",
      "shortcuts",
      "primary action",
      "bindings",
    ],
  },

  // Special pages
  {
    id: "watch-history",
    title: "Watch history",
    description:
      "Configure how viewed files are tracked. Files you open are remembered for quick access later.",
    category: "Special pages",
    to: "/settings/special-pages",
    keywords: ["history", "viewed", "tracking", "clear"],
  },
  {
    id: "search-limits",
    title: "Page limits",
    description: "Configure how many files are fetched for each special page.",
    category: "Special pages",
    to: "/settings/special-pages",
    keywords: [
      "search",
      "limit",
      "max",
      "results",
      "random inbox",
      "recent",
      "views",
      "most viewed",
      "longest viewed",
      "remote history",
    ],
  },
  {
    id: "scratchpad",
    title: "Scratchpad",
    description:
      "Configure the remote page where you can send files to process later in Hydrus.",
    category: "Special pages",
    to: "/settings/special-pages",
    keywords: ["remote page", "hydrus", "send", "temporary"],
  },

  // PIN
  {
    id: "pin-lock",
    title: "PIN lock",
    description:
      "Set a PIN to lock the app when opening a new session.",
    category: "PIN",
    to: "/settings/pin",
    keywords: ["security", "password", "lock", "timeout", "privacy"],
  },
];

function matchesWordPrefix(text: string, term: string): boolean {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((word) => word.startsWith(term));
}

export function filterSettingsEntries(
  query: string,
): Array<SettingsSearchEntry> {
  const terms = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (terms.length === 0) return [];

  const isSingleChar = terms.length === 1 && terms[0].length === 1;

  const scored: Array<{ entry: SettingsSearchEntry; score: number }> = [];

  for (const entry of SETTINGS_SEARCH_ENTRIES) {
    const titleLower = entry.title.toLowerCase();
    const categoryLower = entry.category.toLowerCase();

    if (isSingleChar) {
      const term = terms[0];
      if (matchesWordPrefix(titleLower, term)) {
        scored.push({ entry, score: 2 });
      } else if (matchesWordPrefix(categoryLower, term)) {
        scored.push({ entry, score: 1 });
      }
      continue;
    }

    const visibleText = `${titleLower} ${categoryLower}`;
    const keywordsText = entry.keywords.join(" ").toLowerCase();
    const allMatched = terms.every((term) => {
      if (term.length <= 2) {
        return (
          matchesWordPrefix(visibleText, term) ||
          matchesWordPrefix(keywordsText, term)
        );
      }
      return visibleText.includes(term) || keywordsText.includes(term);
    });

    if (!allMatched) continue;

    const titleHit = terms.every((term) => titleLower.includes(term));
    scored.push({ entry, score: titleHit ? 2 : 1 });
  }

  return scored.sort((a, b) => b.score - a.score).map((item) => item.entry);
}
