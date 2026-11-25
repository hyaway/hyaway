// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryBuilder } from "react-querybuilder";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fieldGroups } from "../-lib/query-builder-fields";
import { queryToHydrusSearch } from "../-lib/query-to-hydrus-search";
import {
  QBOperatorSelect,
  QBValueEditor,
  SystemFieldCombobox,
} from "./query-builder-controls";
import type { Field, OptionGroup, RuleGroupType } from "react-querybuilder";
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

function renderNamespaceInput(
  tagNamespace = "character",
  field = "num_namespace_tags",
) {
  const onQueryChange = vi.fn();
  const rule = {
    id: "namespace-count",
    field,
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
    input: screen.getByRole("combobox", { name: "Tag namespace" }),
  };
}

it("prioritizes direct predicates without reordering groups when searching", async () => {
  const groups = [
    {
      label: "dimensions",
      options: [
        { name: "width", label: "width" },
        { name: "height", label: "height" },
      ],
    },
    {
      label: "duration",
      options: [{ name: "duration_value", label: "duration" }],
    },
    {
      label: "other",
      options: [
        { name: "ratio", label: "ratio" },
        { name: "hash", label: "hash" },
      ],
    },
    {
      label: "inline",
      inline: true,
      options: [
        { name: "inbox", label: "inbox" },
        { name: "archive", label: "archive" },
      ],
    },
  ] satisfies Array<OptionGroup<Field> & { inline?: boolean }>;
  render(<SystemFieldCombobox fieldGroups={groups} onSelect={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Add system predicate" }));
  await screen.findByRole("option", { name: "system:duration" });

  expect(screen.getAllByRole("option")).toEqual([
    screen.getByRole("option", { name: "system:duration" }),
    screen.getByRole("option", { name: "system:inbox" }),
    screen.getByRole("option", { name: "system:archive" }),
    screen.getByRole("option", { name: /^dimensions/ }),
    screen.getByRole("option", { name: /^other/ }),
  ]);

  fireEvent.change(screen.getByPlaceholderText("Search system fields…"), {
    target: { value: "system:" },
  });
  await waitFor(() =>
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual([
      "system:width",
      "system:height",
      "system:duration",
      "system:ratio",
      "system:hash",
      "system:inbox",
      "system:archive",
    ]),
  );
});

it("edits a similarity reference hash and custom distance in the search query", () => {
  const onQueryChange = vi.fn();
  render(
    <QueryBuilder
      fields={fieldGroups}
      defaultQuery={{
        combinator: "and",
        rules: [
          {
            id: "similarity",
            field: "similar_to",
            operator: "=",
            value: "4",
            similarHash: "a".repeat(64),
          },
        ],
      }}
      onQueryChange={onQueryChange}
      controlElements={{ valueEditor: QBValueEditor }}
    />,
  );
  onQueryChange.mockClear();
  const hash = screen.getByTitle("Reference hash");
  fireEvent.change(hash, { target: { value: "b".repeat(64) } });
  fireEvent.blur(hash);
  const distance = screen.getByRole("combobox", { name: "Search distance" });
  fireEvent.change(distance, { target: { value: "6" } });
  fireEvent.blur(distance);
  const query = onQueryChange.mock.lastCall![0];
  expect(queryToHydrusSearch(query)).toEqual([
    `system:similar to ${"b".repeat(64)} with distance 6`,
  ]);
});

it.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])("does not commit or blur a text value during %s", (_, keyboardEvent) => {
  const onQueryChange = vi.fn();
  render(
    <QueryBuilder
      fields={fieldGroups}
      defaultQuery={{
        combinator: "and",
        rules: [
          {
            id: "similarity",
            field: "similar_to",
            operator: "=",
            value: "4",
            similarHash: "a".repeat(64),
          },
        ],
      }}
      onQueryChange={onQueryChange}
      controlElements={{ valueEditor: QBValueEditor }}
    />,
  );
  const input = screen.getByTitle<HTMLInputElement>("Reference hash");
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "b".repeat(64) } });
  onQueryChange.mockClear();

  fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

  expect(onQueryChange).not.toHaveBeenCalled();
  expect(input.value).toBe("b".repeat(64));
  expect(document.activeElement).toBe(input);

  fireEvent.keyDown(input, { key: "Enter" });
  expect(queryToHydrusSearch(onQueryChange.mock.lastCall![0])).toEqual([
    `system:similar to ${"b".repeat(64)} with distance 4`,
  ]);
  expect(document.activeElement).not.toBe(input);
});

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

describe("numeric tag input", () => {
  it("offers any namespace only for numeric tag filters", async () => {
    const { input } = renderNamespaceInput("", "tag_as_number");
    fireEvent.focus(input);
    expect(
      await screen.findByRole("option", { name: "any namespace" }),
    ).toBeTruthy();

    cleanup();
    const count = renderNamespaceInput("");
    fireEvent.focus(count.input);
    await screen.findByRole("option", { name: "character" });
    expect(screen.queryByRole("option", { name: "any namespace" })).toBeNull();
  });

  it("selects special namespaces without changing the numeric value", async () => {
    const { input, onQueryChange } = renderNamespaceInput("", "tag_as_number");
    fireEvent.focus(input);
    fireEvent.click(
      await screen.findByRole("option", { name: "any namespace" }),
    );
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [
          expect.objectContaining({
            field: "tag_as_number",
            tagNamespace: "any namespace",
            value: "2",
          }),
        ],
      }),
    );
  });

  it.each(["Enter", "blur"])(
    "commits a custom namespace with %s without updating while typing",
    async (commit) => {
      const { input, onQueryChange } = renderNamespaceInput(
        "page",
        "tag_as_number",
      );
      fireEvent.change(input, { target: { value: "chapter number" } });
      await screen.findByRole("option", { name: /chapter number/ });
      expect(onQueryChange).not.toHaveBeenCalled();
      if (commit === "Enter") {
        fireEvent.keyDown(input, { key: "Enter" });
      } else {
        fireEvent.blur(input);
      }
      await waitFor(() =>
        expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            rules: [
              expect.objectContaining({
                tagNamespace: "chapter number",
                value: "2",
              }),
            ],
          }),
        ),
      );
    },
  );

  it("commits clearing the namespace", async () => {
    const { input, onQueryChange } = renderNamespaceInput(
      "page",
      "tag_as_number",
    );
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.blur(input);
    await waitFor(() =>
      expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          rules: [expect.objectContaining({ tagNamespace: "", value: "2" })],
        }),
      ),
    );
  });

  it("keeps the numeric value buffered until blur", () => {
    const { onQueryChange } = renderNamespaceInput("page", "tag_as_number");
    const valueInput = screen.getByRole("spinbutton", { name: "Value" });
    fireEvent.change(valueInput, { target: { value: "-3" } });
    expect(onQueryChange).not.toHaveBeenCalled();
    fireEvent.blur(valueInput);
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [expect.objectContaining({ tagNamespace: "page", value: "-3" })],
      }),
    );
  });

  it("offers only the supported numeric tag comparators", async () => {
    renderNamespaceInput("page", "tag_as_number");
    fireEvent.click(screen.getByRole("button", { name: "Operator" }));
    expect(
      await screen.findByRole("option", {
        name: "is greater than (>)",
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "is less than (<)" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "is approximately (≈)" }),
    ).toBeTruthy();
    for (const label of [
      "is equal to (=)",
      "is not equal to (≠)",
      "is greater than or equal to (>=)",
      "is less than or equal to (<=)",
    ]) {
      expect(screen.queryByRole("option", { name: label })).toBeNull();
    }
  });
});

function renderRelationshipRule(
  field = "num_file_relationships",
  operator = ">",
) {
  const onQueryChange = vi.fn();
  const rule = {
    id: "file-relationships",
    field,
    operator,
    value: "2",
    ...(field === "num_file_relationships"
      ? { relationshipType: "duplicates" }
      : {}),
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
  return { onQueryChange, rule };
}

describe("file relationship controls", () => {
  it("offers all relationship types and preserves the count", async () => {
    const { onQueryChange } = renderRelationshipRule();
    fireEvent.click(
      screen.getByRole("combobox", { name: "File relationship type" }),
    );
    expect(
      await screen.findByRole("option", { name: "duplicates" }),
    ).toBeTruthy();
    expect(screen.getByRole("option", { name: "alternates" })).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "potential duplicates" }),
    ).toBeTruthy();
    const falsePositives = screen.getByRole("option", {
      name: "false positives",
    });
    fireEvent.pointerDown(falsePositives, { pointerType: "mouse", button: 0 });
    fireEvent.click(falsePositives);
    await waitFor(() =>
      expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          rules: [
            expect.objectContaining({
              relationshipType: "not related/false positive",
              operator: ">",
              value: "2",
            }),
          ],
        }),
      ),
    );
  });

  it("keeps the relationship count buffered until blur", () => {
    const { onQueryChange } = renderRelationshipRule();
    const input = screen.getByRole("spinbutton", { name: "Value" });
    fireEvent.change(input, { target: { value: "3" } });
    expect(onQueryChange).not.toHaveBeenCalled();
    fireEvent.blur(input);
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [
          expect.objectContaining({
            relationshipType: "duplicates",
            operator: ">",
            value: "3",
          }),
        ],
      }),
    );
  });

  it("offers only Hydrus relational operators", async () => {
    renderRelationshipRule();
    fireEvent.click(screen.getByRole("button", { name: "Operator" }));
    for (const label of [
      "is equal to (=)",
      "is greater than (>)",
      "is less than (<)",
      "is approximately (≈)",
    ]) {
      expect(await screen.findByRole("option", { name: label })).toBeTruthy();
    }
    expect(
      screen.queryByRole("option", { name: "is not equal to (≠)" }),
    ).toBeNull();
    expect(
      screen.queryByRole("option", {
        name: "is greater than or equal to (>=)",
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("option", {
        name: "is less than or equal to (<=)",
      }),
    ).toBeNull();
  });

  it("shows an incomplete count without selecting a relationship type", () => {
    const onQueryChange = vi.fn();
    render(
      <QueryBuilder
        fields={fieldGroups}
        defaultQuery={{
          id: "root",
          combinator: "and",
          rules: [
            {
              id: "file-relationships",
              field: "num_file_relationships",
              operator: ">",
              value: "2",
            },
          ],
        }}
        onQueryChange={onQueryChange}
        controlElements={{
          operatorSelector: QBOperatorSelect,
          valueEditor: QBValueEditor,
        }}
      />,
    );
    expect(
      screen.getByRole("combobox", { name: "File relationship type" })
        .textContent,
    ).toContain("Relationship type");
  });

  it("renders duplicate-group quality as a no-value toggle", () => {
    const { onQueryChange } = renderRelationshipRule(
      "file_relationship_quality",
      "is",
    );
    expect(screen.queryByRole("spinbutton")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Negate: change to is not the best quality file in its group",
      }),
    );
    expect(onQueryChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rules: [
          expect.objectContaining({
            field: "file_relationship_quality",
            operator: "is_not",
          }),
        ],
      }),
    );
  });
});
