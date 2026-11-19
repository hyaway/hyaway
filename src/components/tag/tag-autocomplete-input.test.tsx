// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TagAutocompleteInput } from "./tag-autocomplete-input";

vi.mock("@/integrations/hydrus-api/queries/tags", () => ({
  useSearchTagsQuery: () => ({
    data: { tags: [{ value: "creator:sample", count: 1 }] },
  }),
  useFavouriteTagsQuery: () => ({ data: [] }),
  useIsFavouriteTag: () => false,
}));

vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useTagColor: () => "rgb(100, 150, 200)",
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

it.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])(
  "keeps the tag and suggestions intact during %s",
  async (_, keyboardEvent) => {
    const onSubmit = vi.fn();
    const onChange = vi.fn();
    render(
      <TagAutocompleteInput
        ariaLabel="Tag"
        onSubmit={onSubmit}
        onChange={onChange}
        clearOnSelect
        systemTagSuggestions={[]}
      />,
    );
    const input = screen.getByRole<HTMLInputElement>("textbox", {
      name: "Tag",
    });
    fireEvent.change(input, { target: { value: "creator:sample" } });
    await screen.findByRole("option", { name: /creator:sample/ });
    onChange.mockClear();

    fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(input.value).toBe("creator:sample");
    expect(screen.getByRole("listbox")).toBeTruthy();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSubmit).toHaveBeenCalledExactlyOnceWith("creator:sample");
    expect(input.value).toBe("");
    expect(screen.queryByRole("listbox")).toBeNull();
  },
);

it("still commits the tag on blur", () => {
  const onBlur = vi.fn();
  render(
    <TagAutocompleteInput
      ariaLabel="Tag"
      onBlur={onBlur}
      clearOnSelect
      systemTagSuggestions={[]}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Tag" });
  fireEvent.change(input, { target: { value: "creator:sample" } });
  fireEvent.blur(input);
  expect(onBlur).toHaveBeenCalledExactlyOnceWith("creator:sample");
  expect(input.value).toBe("");
});
