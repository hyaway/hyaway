// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  ALL_SETTINGS_NAV_ITEMS,
  SETTINGS_NAV_GROUPS,
  SETTINGS_SEARCH_ENTRIES,
  filterSettingsEntries,
} from "./settings-nav-config";

describe("settings-nav-config", () => {
  it("keeps Connection and PIN in standalone groups", () => {
    const connectionGroup = SETTINGS_NAV_GROUPS.find((g) =>
      g.items.some((item) => item.to === "/settings/connection"),
    );
    const pinGroup = SETTINGS_NAV_GROUPS.find((g) =>
      g.items.some((item) => item.to === "/settings/pin"),
    );

    expect(connectionGroup?.items).toHaveLength(1);
    expect(pinGroup?.items).toHaveLength(1);
    expect(connectionGroup?.id).not.toBe(pinGroup?.id);
  });

  it("matches settings across title, category, and keywords", () => {
    expect(filterSettingsEntries("")).toEqual([]);
    expect(filterSettingsEntries("   ")).toEqual([]);

    const swipeResults = filterSettingsEntries("swipe threshold");
    expect(swipeResults.map((e) => e.id)).toContain("review-controls");

    const pinResults = filterSettingsEntries("timeout");
    expect(pinResults.map((e) => e.id)).toContain("pin-lock");

    const blurhashResults = filterSettingsEntries("blurhash");
    expect(blurhashResults.map((e) => e.id)).toContain("thumbnail-gallery");

    // Single-letter queries only match visible title/category word starts
    const singleCharResults = filterSettingsEntries("t");
    expect(singleCharResults.map((e) => e.id)).toContain("theme");
    expect(singleCharResults.map((e) => e.id)).toContain("thumbnail-gallery");
    expect(singleCharResults.map((e) => e.id)).not.toContain("review-controls");
  });

  it("maps every search entry to a valid nav route with unique IDs", () => {
    const validRoutes = new Set<string>([
      "/settings",
      ...ALL_SETTINGS_NAV_ITEMS.map((i) => i.to),
    ]);
    const ids = new Set<string>();

    for (const entry of SETTINGS_SEARCH_ENTRIES) {
      expect(validRoutes.has(entry.to)).toBe(true);
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
    }
  });
});
