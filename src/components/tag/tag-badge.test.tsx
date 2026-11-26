// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SearchTagList, TagBadgeFromString } from "./tag-badge";
import type { ComponentProps, ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  namespaceColor: vi.fn((namespace?: string) => `color:${namespace}`),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColor: mocks.namespaceColor,
}));
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useIsFavouriteTag: () => false,
}));
vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "dark",
}));
vi.mock("@/components/tag/tag-actions", () => ({
  isSystemTag: (tag: string) => tag.startsWith("system:"),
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

afterEach(() => {
  cleanup();
  mocks.namespaceColor.mockClear();
});

it("shortens similarity hashes visually and keeps the full predicate in the tooltip", () => {
  const hash = `abcdef${"0".repeat(52)}123456`;
  const displayTag = `system:similar to ${hash} with distance 4`;
  const { container } = render(<TagBadgeFromString displayTag={displayTag} />);
  expect(container.textContent).toContain("similar to ab…56 with distance 4");
  expect(container.textContent).not.toContain(hash);
  expect(container.firstElementChild?.getAttribute("title")).toBe(displayTag);
});

it("shortens multiple reference hashes without changing their case", () => {
  const hash = `abcdef${"0".repeat(52)}123456`;
  const { container } = render(
    <TagBadgeFromString
      displayTag={`system:similar to ${hash}, ${hash.toUpperCase()}`}
    />,
  );
  expect(container.textContent).toContain("similar to ab…56, AB…56");
});

it.each([`tag:${"a".repeat(64)}`, "system:similar to abcd with distance 4"])(
  "preserves ordinary tags and incomplete hashes: %s",
  (displayTag) => {
    const { container } = render(
      <TagBadgeFromString displayTag={displayTag} />,
    );
    expect(container.textContent.replace(": ", ":")).toBe(displayTag);
    expect(container.firstElementChild?.getAttribute("title")).toBeNull();
  },
);

it.each([
  ["system:number of character tags > 2", "character"],
  ["system:number of original creator tags = 1", "original creator"],
  ["system:number of unnamespaced tags > 0", ""],
  ["system:tag as number page > 10", "page"],
  ["system:tag as number original creator < 4", "original creator"],
  ["system:tag as number unnamespaced ≈ 0", ""],
  ["system:tag as number any namespace > 2", "system"],
])("infers color namespace from %s", (displayTag, namespace) => {
  const { container } = render(<TagBadgeFromString displayTag={displayTag} />);
  expect(mocks.namespaceColor).toHaveBeenCalledWith(namespace);
  expect(container.firstElementChild?.getAttribute("style")).toContain(
    `--badge-overlay: color:${namespace}`,
  );
});

it.each([false, true])(
  "preserves search badge identity across reordering and removal (interactive=%s)",
  (interactive) => {
    const { container, rerender } = render(
      <SearchTagList
        interactive={interactive}
        tags={[
          "creator:alice",
          "series:show",
          ["character:hero", "series:other"],
        ]}
      />,
    );
    const badges = [...container.querySelectorAll('[data-slot="badge"]')];

    rerender(
      <SearchTagList
        interactive={interactive}
        tags={[
          ["character:hero", "series:other"],
          "series:show",
          "creator:alice",
        ]}
      />,
    );
    expect([...container.querySelectorAll('[data-slot="badge"]')]).toEqual([
      badges[2],
      badges[3],
      badges[1],
      badges[0],
    ]);
    expect(container.querySelector('[data-slot="badge"]')).toBe(badges[2]);

    rerender(
      <SearchTagList
        interactive={interactive}
        tags={["series:show", "creator:alice"]}
      />,
    );
    const remaining = container.querySelectorAll('[data-slot="badge"]');
    expect(remaining[0]).toBe(badges[1]);
    expect(remaining[1]).toBe(badges[0]);
  },
);

it.each([false, true])(
  "keeps duplicate search tags and OR groups distinct (interactive=%s)",
  (interactive) => {
    const tags = [
      "creator:alice",
      "creator:alice",
      ["series:show", "character:hero"],
      ["series:show", "character:hero"],
    ];
    const { container, rerender } = render(
      <SearchTagList interactive={interactive} tags={tags} />,
    );
    const badges = [...container.querySelectorAll('[data-slot="badge"]')];

    rerender(
      <SearchTagList interactive={interactive} tags={["landscape", ...tags]} />,
    );

    const updated = container.querySelectorAll('[data-slot="badge"]');
    expect(updated).toHaveLength(badges.length + 1);
    badges.forEach((badge, index) => {
      expect(updated[index + 1]).toBe(badge);
    });
  },
);
