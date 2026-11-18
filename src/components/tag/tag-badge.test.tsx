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
