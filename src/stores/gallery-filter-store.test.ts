// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { beforeEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  getEffectiveDefaultHiddenStatuses,
  getGalleryFilterViewKey,
  isFileHiddenByStatusFilter,
  useDefaultGalleryHiddenStatuses,
  useGalleryFilterActions,
  useGalleryHiddenStatuses,
  useHasGalleryFilterOverride,
} from "./gallery-filter-store";

describe("isFileHiddenByStatusFilter", () => {
  const activeInbox = { is_inbox: true, is_trashed: false, is_deleted: false };
  const activeArchived = {
    is_inbox: false,
    is_trashed: false,
    is_deleted: false,
  };
  const trashedInbox = { is_inbox: true, is_trashed: true, is_deleted: true };
  const trashedArchived = {
    is_inbox: false,
    is_trashed: true,
    is_deleted: true,
  };
  const permanentlyDeleted = {
    is_inbox: false,
    is_trashed: false,
    is_deleted: true,
  };

  it("shows everything when no statuses are hidden", () => {
    expect(isFileHiddenByStatusFilter(activeInbox, [])).toBe(false);
    expect(isFileHiddenByStatusFilter(activeArchived, [])).toBe(false);
    expect(isFileHiddenByStatusFilter(trashedInbox, [])).toBe(false);
    expect(isFileHiddenByStatusFilter(trashedArchived, [])).toBe(false);
    expect(isFileHiddenByStatusFilter(permanentlyDeleted, [])).toBe(false);
  });

  it("keeps trash state orthogonal to inbox and archive", () => {
    // Hiding archived hides active archived files, but NOT trashed-archived files.
    expect(isFileHiddenByStatusFilter(activeArchived, ["archived"])).toBe(true);
    expect(isFileHiddenByStatusFilter(trashedArchived, ["archived"])).toBe(
      false,
    );

    // Hiding inbox hides active inbox files, but NOT trashed-inbox files.
    expect(isFileHiddenByStatusFilter(activeInbox, ["inbox"])).toBe(true);
    expect(isFileHiddenByStatusFilter(trashedInbox, ["inbox"])).toBe(false);

    // Hiding trashed hides trashed files from both inbox and archive.
    expect(isFileHiddenByStatusFilter(trashedInbox, ["trashed"])).toBe(true);
    expect(isFileHiddenByStatusFilter(trashedArchived, ["trashed"])).toBe(true);
    expect(isFileHiddenByStatusFilter(permanentlyDeleted, ["trashed"])).toBe(
      false,
    );

    // Hiding deleted hides permanently deleted files, not trashed files.
    expect(isFileHiddenByStatusFilter(permanentlyDeleted, ["deleted"])).toBe(
      true,
    );
    expect(isFileHiddenByStatusFilter(trashedArchived, ["deleted"])).toBe(
      false,
    );
  });
});

describe("getGalleryFilterViewKey", () => {
  it("derives stable keys from review sources and fallback keys", () => {
    expect(getGalleryFilterViewKey({ type: "remotePage", pageKey: "p1" })).toBe(
      "remotePage:p1",
    );
    expect(
      getGalleryFilterViewKey({ type: "searchPage", entryKey: "s1" }),
    ).toBe("searchPage:s1");
    expect(
      getGalleryFilterViewKey({
        type: "predefinedSearch",
        key: "recentlyInboxed",
      }),
    ).toBe("predefinedSearch:recentlyInboxed");
    expect(getGalleryFilterViewKey(undefined, "localHistory")).toBe(
      "localHistory",
    );
    expect(getGalleryFilterViewKey(undefined)).toBeUndefined();
  });
});

describe("useGalleryHiddenStatuses (persisted default + session overrides)", () => {
  beforeEach(() => {
    const { result } = renderHook(() => useGalleryFilterActions());
    act(() => result.current.resetAll());
  });

  it("toggles per-view overrides independently and supports Show all", () => {
    const { result: actions } = renderHook(() => useGalleryFilterActions());
    const { result: viewA } = renderHook(() =>
      useGalleryHiddenStatuses("remotePage:a"),
    );
    const { result: viewB } = renderHook(() =>
      useGalleryHiddenStatuses("remotePage:b"),
    );

    expect(viewA.current).toEqual([]);
    expect(viewB.current).toEqual([]);

    act(() => {
      actions.current.toggleStatusVisible("remotePage:a", "trashed");
      actions.current.toggleStatusVisible("remotePage:a", "archived");
    });

    expect(viewA.current).toEqual(["archived", "trashed"]);
    expect(viewB.current).toEqual([]);

    act(() => {
      actions.current.showAllStatuses("remotePage:a");
    });
    expect(viewA.current).toEqual([]);
  });

  it("inherits default, supports Show all override, Reset to default, and Set as default", () => {
    const { result: actions } = renderHook(() => useGalleryFilterActions());
    const { result: defaults } = renderHook(() =>
      useDefaultGalleryHiddenStatuses(),
    );
    const { result: viewA } = renderHook(() =>
      useGalleryHiddenStatuses("remotePage:a"),
    );
    const { result: hasOverrideA } = renderHook(() =>
      useHasGalleryFilterOverride("remotePage:a"),
    );
    const { result: viewB } = renderHook(() =>
      useGalleryHiddenStatuses("remotePage:b"),
    );

    act(() => {
      actions.current.setDefaultHiddenStatuses(["archived", "trashed"]);
    });

    expect(viewA.current).toEqual(["archived", "trashed"]);
    expect(viewB.current).toEqual(["archived", "trashed"]);
    expect(hasOverrideA.current).toBe(false);

    // Show all overrides viewA to [] without touching default or viewB
    act(() => {
      actions.current.showAllStatuses("remotePage:a");
    });
    expect(viewA.current).toEqual([]);
    expect(hasOverrideA.current).toBe(true);
    expect(viewB.current).toEqual(["archived", "trashed"]);

    // Reset to default restores inheritance
    act(() => {
      actions.current.resetViewToDefault("remotePage:a");
    });
    expect(viewA.current).toEqual(["archived", "trashed"]);
    expect(hasOverrideA.current).toBe(false);

    // Set as default updates the global default from the view's current state
    act(() => {
      actions.current.toggleStatusVisible("remotePage:a", "trashed");
    });
    expect(viewA.current).toEqual(["archived"]);
    act(() => {
      actions.current.setViewAsDefault("remotePage:a");
    });
    expect(defaults.current).toEqual(["archived"]);
    expect(hasOverrideA.current).toBe(false);
    expect(viewB.current).toEqual(["archived"]);
  });

  it("excludes conflicting status from inherited defaults on status-specific routes", () => {
    expect(
      getEffectiveDefaultHiddenStatuses(
        ["archived", "trashed"],
        "predefinedSearch:recentlyArchived",
      ),
    ).toEqual(["trashed"]);
    expect(
      getEffectiveDefaultHiddenStatuses(
        ["archived", "trashed"],
        "predefinedSearch:recentlyTrashed",
      ),
    ).toEqual(["archived"]);
    expect(
      getEffectiveDefaultHiddenStatuses(
        ["inbox", "trashed"],
        "predefinedSearch:recentlyInboxed",
      ),
    ).toEqual(["trashed"]);
  });
});
