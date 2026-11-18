// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TagBadgeFromString } from "./tag-badge";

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

afterEach(() => {
  cleanup();
  mocks.namespaceColor.mockClear();
});

it("shortens similarity hashes visually and keeps the full predicate in the tooltip", () => {
  const hash = `abcdef${"0".repeat(52)}123456`;
  const displayTag = `system:similar to ${hash} with distance 4`;
  const { container } = render(<TagBadgeFromString displayTag={displayTag} />);
  expect(container.textContent).toContain(
    "similar to ab…56 with distance 4",
  );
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
  expect(container.textContent).toContain(
    "similar to ab…56, AB…56",
  );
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
