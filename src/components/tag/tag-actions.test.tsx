// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TagActionMenu, TagActionTrigger } from "./tag-actions";

const mocks = vi.hoisted(() => ({
  canEditFileTags: true,
  queryState: {
    relationships: {
      parents: [] as Array<string>,
      siblings: [] as Array<string>,
      idealTag: undefined as string | undefined,
    },
    isPending: false,
    isError: false,
  },
  useTagSiblingsAndParentsQuery: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useParams: () => ({}),
}));

vi.mock("@/stores/search-queries-store", () => ({
  useOtherSearchKeys: () => [],
  usePinnedSearchKeys: () => [],
  useSearchDisplayName: () => "Search",
  useSearchQueriesActions: () => ({
    createOrReuseSearchFromTag: vi.fn(() => "search-1"),
    setSearchStagedQuery: vi.fn(),
  }),
  useSearchQueryEntry: () => ({
    staged: { query: { rules: [] } },
  }),
}));

vi.mock("@/stores/sidebar-store", () => ({
  useSidebarStoreActions: () => ({
    setDesktopOpen: vi.fn(),
    setMobileOpen: vi.fn(),
  }),
}));

vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "dark",
}));

vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColor: () => "rgb(100, 150, 200)",
}));

vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useHasPermission: () => mocks.canEditFileTags,
}));

vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useCanEditFileTags: () => mocks.canEditFileTags,
  useIsFavouriteTag: () => false,
  useSetFavouriteTagsMutation: () => ({ mutate: vi.fn() }),
  useTagSiblingsAndParentsQuery: (tag: string, enabled?: boolean) => {
    mocks.useTagSiblingsAndParentsQuery(tag, enabled);
    return mocks.queryState;
  },
}));

afterEach(() => {
  cleanup();
  mocks.canEditFileTags = true;
  mocks.queryState = {
    relationships: { parents: [], siblings: [], idealTag: undefined },
    isPending: false,
    isError: false,
  };
  mocks.useTagSiblingsAndParentsQuery.mockClear();
});

function renderMenu(tag = "character:samus") {
  return render(
    <TagActionMenu>
      <TagActionTrigger tag={tag}>{tag}</TagActionTrigger>
    </TagActionMenu>,
  );
}

describe("TagActionMenu relationships", () => {
  it("does not query siblings or parents while the menu is closed", () => {
    renderMenu();
    expect(mocks.useTagSiblingsAndParentsQuery).not.toHaveBeenCalled();
  });

  it("queries on menu open and shows counts for parents and siblings", () => {
    mocks.queryState = {
      relationships: {
        parents: ["series:metroid", "female"],
        siblings: ["character:samus aran"],
        idealTag: "character:samus aran",
      },
      isPending: false,
      isError: false,
    };

    renderMenu("character:samus");
    fireEvent.click(screen.getByRole("button", { name: "character:samus" }));

    expect(mocks.useTagSiblingsAndParentsQuery).toHaveBeenCalledWith(
      "character:samus",
      true,
    );

    const parentsTrigger = screen.getByRole("menuitem", { name: /Parents/ });
    const siblingsTrigger = screen.getByRole("menuitem", { name: /Siblings/ });
    expect(parentsTrigger.textContent).toContain("2");
    expect(siblingsTrigger.textContent).toContain("1");
    expect(parentsTrigger.hasAttribute("data-disabled")).toBe(false);
    expect(siblingsTrigger.hasAttribute("data-disabled")).toBe(false);
  });

  it("disables empty parents and siblings triggers once loaded", () => {
    renderMenu("rare tag");
    fireEvent.click(screen.getByRole("button", { name: "rare tag" }));

    const parentsTrigger = screen.getByRole("menuitem", { name: /Parents/ });
    const siblingsTrigger = screen.getByRole("menuitem", { name: /Siblings/ });
    expect(parentsTrigger.hasAttribute("data-disabled")).toBe(true);
    expect(siblingsTrigger.hasAttribute("data-disabled")).toBe(true);
  });

  it("keeps triggers enabled with a loading indicator while pending", () => {
    mocks.queryState = {
      relationships: { parents: [], siblings: [], idealTag: undefined },
      isPending: true,
      isError: false,
    };

    renderMenu("character:samus");
    fireEvent.click(screen.getByRole("button", { name: "character:samus" }));

    const parentsTrigger = screen.getByRole("menuitem", { name: /Parents/ });
    const siblingsTrigger = screen.getByRole("menuitem", { name: /Siblings/ });
    expect(parentsTrigger.hasAttribute("data-disabled")).toBe(false);
    expect(siblingsTrigger.hasAttribute("data-disabled")).toBe(false);
    expect(screen.getAllByRole("status", { name: "Loading" })).toHaveLength(2);
  });

  it("hides parents and siblings sections without Edit File Tags permission", () => {
    mocks.canEditFileTags = false;

    renderMenu("character:samus");
    fireEvent.click(screen.getByRole("button", { name: "character:samus" }));

    expect(screen.queryByRole("menuitem", { name: /Parents/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Siblings/ })).toBeNull();
  });
});
