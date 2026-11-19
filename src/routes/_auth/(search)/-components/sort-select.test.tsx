// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SortSection } from "./sort-select";

vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useDefaultNamespaceSorts: () => [],
  useNamespaceColor: () => "rgb(100, 150, 200)",
  useNamespaceColors: () => ({ creator: "rgb(100, 150, 200)" }),
}));

vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "dark",
}));

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderNamespaceSort() {
  const onSortChange = vi.fn();
  render(
    <SortSection
      sort={{ mode: "namespaces", namespaces: ["creator"], sortAsc: true }}
      onSortChange={onSortChange}
      onSortAscToggle={vi.fn()}
    />,
  );
  return {
    onSortChange,
    input: screen.getByRole<HTMLInputElement>("textbox", {
      name: "Namespace sort",
    }),
  };
}

it.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])("does not commit a namespace sort during %s", async (_, keyboardEvent) => {
  const { input, onSortChange } = renderNamespaceSort();
  fireEvent.change(input, { target: { value: "character" } });
  await screen.findByRole("option", { name: /character/ });

  fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

  expect(onSortChange).not.toHaveBeenCalled();
  expect(input.value).toBe("character");
  expect(screen.getByRole("listbox")).toBeTruthy();

  fireEvent.keyDown(input, { key: "Enter" });
  expect(onSortChange).toHaveBeenCalledExactlyOnceWith({
    mode: "namespaces",
    namespaces: ["character"],
    sortAsc: true,
  });
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("still commits a namespace sort on blur", () => {
  const { input, onSortChange } = renderNamespaceSort();
  fireEvent.change(input, { target: { value: "character" } });
  fireEvent.blur(input);
  expect(onSortChange).toHaveBeenCalledExactlyOnceWith({
    mode: "namespaces",
    namespaces: ["character"],
    sortAsc: true,
  });
});
