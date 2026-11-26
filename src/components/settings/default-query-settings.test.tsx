// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { defaultStaged } from "@/stores/search-defaults";
import { DefaultQuerySettings } from "./default-query-settings";
import type { SearchState } from "@/stores/search-defaults";

const mocks = vi.hoisted(() => ({
  useDefaultQuery: vi.fn<() => SearchState>(),
  setDefaultQuery: vi.fn<(state: SearchState) => void>(),
}));
vi.mock("@/stores/search-settings-store", () => ({
  useDefaultQuery: mocks.useDefaultQuery,
  useSearchSettingsActions: () => ({
    setDefaultQuery: mocks.setDefaultQuery,
    resetDefaultQuery: vi.fn(),
  }),
}));
vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "light",
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColor: (namespace: string) => `color:${namespace}`,
}));
vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useIsFavouriteTag: () => false,
}));
vi.mock("@/components/tag/tag-actions", () => ({
  isSystemTag: (tag: string) => tag.startsWith("system:"),
  useFavouriteTagAction: () => undefined,
}));

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

function query(withIds = true): SearchState {
  return {
    ...defaultStaged(),
    query: {
      combinator: "and",
      rules: ["creator:alice", "series:show", "series:show"].map(
        (value, index) => ({
          ...(withIds ? { id: `rule-${index}` } : {}),
          field: "tag",
          operator: "=",
          value,
        }),
      ),
    },
  };
}

test.each([false, true])(
  "preserves default-query badges when rules are reordered (withIds=%s)",
  (withIds) => {
    const initial = query(withIds);
    mocks.useDefaultQuery.mockReturnValue(initial);
    const { container, rerender } = render(<DefaultQuerySettings />);
    const badges = [...container.querySelectorAll('[data-slot="badge"]')];
    mocks.useDefaultQuery.mockReturnValue({
      ...initial,
      query: {
        ...initial.query,
        rules: withIds
          ? [
              initial.query.rules[2],
              initial.query.rules[0],
              initial.query.rules[1],
            ]
          : [
              initial.query.rules[1],
              initial.query.rules[2],
              initial.query.rules[0],
            ],
      },
    });

    rerender(<DefaultQuerySettings />);

    const updated = container.querySelectorAll('[data-slot="badge"]');
    const expected = withIds
      ? [badges[2], badges[0], badges[1]]
      : [badges[1], badges[2], badges[0]];
    expected.forEach((badge, index) => expect(updated[index]).toBe(badge));
  },
);

test("removes the selected rule without recycling the remaining duplicate badges", () => {
  const initial = query();
  mocks.useDefaultQuery.mockReturnValue(initial);
  const { container, rerender } = render(<DefaultQuerySettings />);
  const badges = [...container.querySelectorAll('[data-slot="badge"]')];
  fireEvent.click(screen.getByRole("button", { name: /alice/ }));
  fireEvent.click(
    screen.getByRole("menuitem", { name: "Remove from default" }),
  );
  expect(mocks.setDefaultQuery).toHaveBeenCalledExactlyOnceWith({
    ...initial,
    query: { ...initial.query, rules: initial.query.rules.slice(1) },
  });
  mocks.useDefaultQuery.mockReturnValue(mocks.setDefaultQuery.mock.calls[0][0]);

  rerender(<DefaultQuerySettings />);

  const remaining = container.querySelectorAll('[data-slot="badge"]');
  expect(remaining).toHaveLength(2);
  expect(remaining[0]).toBe(badges[1]);
  expect(remaining[1]).toBe(badges[2]);
});
