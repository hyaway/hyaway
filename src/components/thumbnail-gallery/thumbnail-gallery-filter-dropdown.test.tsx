// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DropdownMenu,
  DropdownMenuContent,
} from "@/components/ui-primitives/dropdown-menu";
import {
  useGalleryFilterActions,
  useGalleryHiddenStatuses,
} from "@/stores/gallery-filter-store";
import { ThumbnailGalleryFilterSubmenu } from "./thumbnail-gallery-filter-dropdown";

const VIEW_KEY = "remotePage:test-page";

describe("ThumbnailGalleryFilterSubmenu", () => {
  beforeEach(() => {
    const { result } = renderHook(() => useGalleryFilterActions());
    act(() => result.current.resetAll());
  });

  it("shows all statuses checked by default, keeps menu stable, and supports Show all and Reset to default", () => {
    const { result: actions } = renderHook(() => useGalleryFilterActions());
    const { result: hiddenStatuses } = renderHook(() =>
      useGalleryHiddenStatuses(VIEW_KEY),
    );

    render(
      <DropdownMenu open>
        <DropdownMenuContent>
          <ThumbnailGalleryFilterSubmenu viewKey={VIEW_KEY} />
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    fireEvent.click(screen.getByRole("menuitem", { name: /show files/i }));

    const archivedItem = screen.getByRole("menuitemcheckbox", {
      name: "Archived",
    });
    const trashedItem = screen.getByRole("menuitemcheckbox", {
      name: "Trashed",
    });
    expect(archivedItem.getAttribute("aria-checked")).toBe("true");
    expect(trashedItem.getAttribute("aria-checked")).toBe("true");
    expect(
      screen.queryByRole("menuitem", { name: "Reset to default" }),
    ).toBeNull();

    // When all statuses are shown, the slot offers Hide all
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide all" }));
    expect(hiddenStatuses.current).toEqual([
      "inbox",
      "archived",
      "trashed",
      "deleted",
    ]);

    // Show all restores all statuses
    fireEvent.click(screen.getByRole("menuitem", { name: "Show all" }));
    expect(hiddenStatuses.current).toEqual([]);

    // Unchecking Archived and Trashed hides them and switches back to Show all
    fireEvent.click(archivedItem);
    fireEvent.click(trashedItem);
    expect(hiddenStatuses.current).toEqual(["archived", "trashed"]);

    fireEvent.click(screen.getByRole("menuitem", { name: "Show all" }));
    expect(hiddenStatuses.current).toEqual([]);

    // With a custom default, Reset to default appears and restores the default
    act(() => {
      actions.current.setDefaultHiddenStatuses(["archived"]);
    });
    expect(hiddenStatuses.current).toEqual(["archived"]);

    fireEvent.click(screen.getByRole("menuitem", { name: "Show all" }));
    expect(hiddenStatuses.current).toEqual([]);

    fireEvent.click(screen.getByRole("menuitem", { name: "Reset to default" }));
    expect(hiddenStatuses.current).toEqual(["archived"]);
  });
});
