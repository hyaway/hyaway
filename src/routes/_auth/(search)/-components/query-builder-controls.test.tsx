// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryBuilder } from "react-querybuilder";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fieldGroups } from "../-lib/query-builder-fields";
import { QBOperatorSelect, QBValueEditor } from "./query-builder-controls";
import type { RuleGroupType } from "react-querybuilder";
import type { GetClientOptionsResponse } from "@/integrations/hydrus-api/models";

vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColor: () => "rgb(100, 150, 200)",
  useNamespaceColors: () => ({ creator: "rgb(100, 150, 200)" }),
  useTagColor: () => "rgb(100, 150, 200)",
  useGetClientOptionsQuery: (
    select: (response: GetClientOptionsResponse) => Array<string>,
  ) => ({
    data: select({
      version: 85,
      hydrus_version: 650,
      old_options: { namespace_colours: { creator: [100, 150, 200] } },
      options: {
        default_namespace_sorts: [
          {
            sort_metatype: "namespaces",
            namespaces: ["character"],
            sort_order: 0,
          },
        ],
      },
    }),
    isError: false,
  }),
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

function renderNamespaceInput(tagNamespace = "character") {
  const onQueryChange = vi.fn();
  const rule = {
    id: "namespace-count",
    field: "num_namespace_tags",
    operator: ">",
    value: "2",
    tagNamespace,
  };
  const query: RuleGroupType = {
    id: "root",
    combinator: "and",
    rules: [rule],
  };
  render(
    <QueryBuilder
      fields={fieldGroups}
      defaultQuery={query}
      onQueryChange={onQueryChange}
      controlElements={{
        operatorSelector: QBOperatorSelect,
        valueEditor: QBValueEditor,
      }}
    />,
  );
  onQueryChange.mockClear();
  return {
    onQueryChange,
    rule,
    input: screen.getByRole("textbox", { name: "Tag namespace" }),
  };
}

describe("namespace count input", () => {
  it("filters configured namespaces without updating the query until selected", async () => {
    const { input, onQueryChange } = renderNamespaceInput("");
    fireEvent.focus(input);
    expect(
      await screen.findByRole("option", { name: "character" }),
    ).toBeTruthy();
    expect(screen.getByRole("option", { name: "unnamespaced" })).toBeTruthy();
    fireEvent.change(input, { target: { value: "cre" } });
    expect(onQueryChange).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("option", { name: "creator" }));
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [
          expect.objectContaining({ tagNamespace: "creator", value: "2" }),
        ],
      }),
    );
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  });

  it("commits a custom namespace with Enter without changing the count", async () => {
    const { input, rule, onQueryChange } = renderNamespaceInput();
    fireEvent.change(input, { target: { value: "custom namespace" } });
    await screen.findByRole("option", { name: /custom namespace/ });
    expect(onQueryChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() =>
      expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          rules: [
            expect.objectContaining({
              ...rule,
              tagNamespace: "custom namespace",
            }),
          ],
        }),
      ),
    );
  });

  it("commits typed namespaces on blur like the other builder inputs", async () => {
    const { input, onQueryChange } = renderNamespaceInput();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "cre" } });
    fireEvent.blur(input);
    await waitFor(() =>
      expect(onQueryChange).toHaveBeenCalledWith(
        expect.objectContaining({
          rules: [expect.objectContaining({ tagNamespace: "cre" })],
        }),
      ),
    );
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [expect.objectContaining({ tagNamespace: "cre" })],
      }),
    );
  });

  it("keeps the numeric count buffered until blur", () => {
    const { rule, onQueryChange } = renderNamespaceInput();
    const input = screen.getByRole("spinbutton", { name: "Value" });
    fireEvent.change(input, { target: { value: "3" } });
    expect(onQueryChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [expect.objectContaining({ ...rule, value: "3" })],
      }),
    );
  });
});
