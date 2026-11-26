// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { TagsSidebar } from "./tags-sidebar";
import type * as ReactVirtual from "@tanstack/react-virtual";
import type { ComponentProps, ReactNode } from "react";

vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "light",
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColor: (namespace: string) =>
    namespace === "creator" ? "rgb(255, 0, 0)" : "rgb(0, 0, 255)",
}));
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useIsFavouriteTag: () => false,
}));
vi.mock("@/components/tag/tag-actions", () => ({
  TagActionMenu: ({ children }: { children: ReactNode }) => children,
  TagActionTrigger: ({
    tag,
    triggerRef,
    ...props
  }: ComponentProps<"button"> & {
    tag: string;
    triggerRef: ComponentProps<"button">["ref"];
  }) => <button ref={triggerRef} aria-label={tag} {...props} />,
}));
vi.mock("@/components/ui-primitives/scroll-area", () => ({
  ScrollArea: ({ children, ref }: ComponentProps<"div">) => (
    <div ref={ref}>{children}</div>
  ),
}));
vi.mock("@tanstack/react-virtual", async (importOriginal) => {
  const actual = await importOriginal<typeof ReactVirtual>();
  return {
    ...actual,
    useVirtualizer: (options: Parameters<typeof actual.useVirtualizer>[0]) =>
      actual.useVirtualizer({
        ...options,
        initialRect: { width: 300, height: 600 },
        observeElementRect: (_instance, callback) => {
          callback({ width: 300, height: 600 });
        },
        observeElementOffset: (_instance, callback) => {
          callback(0, false);
        },
        measureElement: () => 32,
      }),
  };
});

afterEach(cleanup);

const creator = { namespace: "creator", tag: "artist", count: 1 };
const series = { namespace: "series", tag: "show", count: 2 };
const props = {
  tags: [series, creator],
  itemsCount: 2,
  title: "Tags",
  showIndex: true,
};

test("sorting moves each tag's existing colored badge instead of recoloring another tag's row", () => {
  const { rerender } = render(<TagsSidebar {...props} />);
  const creatorBadge = screen
    .getByText("artist")
    .closest('[data-slot="badge"]');
  const seriesBadge = screen.getByText("show").closest('[data-slot="badge"]');
  expect(creatorBadge?.getAttribute("style")).toContain("rgb(255, 0, 0)");
  expect(seriesBadge?.getAttribute("style")).toContain("rgb(0, 0, 255)");

  rerender(<TagsSidebar {...props} tags={[creator, series]} />);

  expect(
    screen.getAllByRole("button").map((button) => button.ariaLabel),
  ).toEqual(["creator:artist", "series:show"]);
  expect(screen.getByText("artist").closest('[data-slot="badge"]')).toBe(
    creatorBadge,
  );
  expect(screen.getByText("show").closest('[data-slot="badge"]')).toBe(
    seriesBadge,
  );
});

test("filtering retains the matching tag's colored badge when its row index changes", () => {
  render(<TagsSidebar {...props} />);
  const creatorBadge = screen
    .getByText("artist")
    .closest('[data-slot="badge"]');

  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "creator" },
  });

  expect(screen.queryByText("show")).toBeNull();
  expect(screen.getByText("artist").closest('[data-slot="badge"]')).toBe(
    creatorBadge,
  );
  expect(screen.getByText("1 of 2 tags")).toBeTruthy();
});
