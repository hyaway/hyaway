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
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NamespaceSelect } from "./namespace-select";

const mocks = vi.hoisted(() => ({
  namespaceError: false,
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useNamespaceColors: () => ({ "": "rgb(100, 150, 200)" }),
  useGetClientOptionsQuery: () => ({
    data: mocks.namespaceError
      ? undefined
      : ["chapter", "character", "creator", "series"],
    isError: mocks.namespaceError,
    isLoading: false,
  }),
}));

beforeEach(() => {
  mocks.namespaceError = false;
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

it("offers unnamespaced with its color when configured suggestions cannot load", async () => {
  mocks.namespaceError = true;
  const onChange = vi.fn();
  render(
    <NamespaceSelect value="creator" onChange={onChange} includeUnnamespaced />,
  );
  const input = screen.getByRole("textbox", { name: "Namespace" });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "" } });
  const option = await screen.findByRole("option", { name: "unnamespaced" });
  expect(option.querySelector("span")?.style.color).toBe("rgb(100, 150, 200)");
  fireEvent.click(option);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("unnamespaced");
});

it("allows custom values without client options, without committing search text", async () => {
  const onChange = vi.fn();
  render(<NamespaceSelect value="creator" onChange={onChange} />);
  const input = screen.getByRole("textbox", { name: "Namespace" });
  fireEvent.change(input, { target: { value: " Custom Namespace " } });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.click(
    await screen.findByRole("option", { name: /custom namespace/ }),
  );
  await waitFor(() =>
    expect(onChange).toHaveBeenCalledExactlyOnceWith("custom namespace"),
  );
});

it("keeps all namespaces visible with matches first", async () => {
  render(<NamespaceSelect value="" onChange={vi.fn()} includeUnnamespaced />);
  const input = screen.getByRole("textbox", { name: "Namespace" });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "c" } });
  await waitFor(() => expect(screen.getAllByRole("option").length).toBe(6));
  expect(
    screen
      .getAllByRole("option")
      .slice(1)
      .map((option) => option.textContent),
  ).toEqual(["chapter", "character", "creator", "unnamespaced", "series"]);
});

it("commits an empty value instead of restoring the previous namespace", () => {
  const onChange = vi.fn();
  render(<NamespaceSelect value="creator" onChange={onChange} />);
  const input = screen.getByRole("textbox", { name: "Namespace" });
  fireEvent.change(input, { target: { value: "" } });
  fireEvent.blur(input);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("");
});

it.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])("does not commit a namespace during %s", async (_, keyboardEvent) => {
  const onChange = vi.fn();
  render(<NamespaceSelect value="creator" onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("textbox", {
    name: "Namespace",
  });
  fireEvent.change(input, { target: { value: "custom namespace" } });
  await screen.findByRole("option", { name: /custom namespace/ });

  fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

  expect(onChange).not.toHaveBeenCalled();
  expect(input.value).toBe("custom namespace");
  expect(screen.getByRole("listbox")).toBeTruthy();

  fireEvent.keyDown(input, { key: "Enter" });
  expect(onChange).toHaveBeenCalledExactlyOnceWith("custom namespace");
  expect(screen.queryByRole("listbox")).toBeNull();
});
