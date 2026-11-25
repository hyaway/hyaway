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
import { useState } from "react";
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
    "PointerEvent",
    class extends MouseEvent {
      pointerType: string;
      pointerId: number;
      isPrimary: boolean;
      constructor(type: string, options: PointerEventInit = {}) {
        super(type, options);
        this.pointerType = options.pointerType ?? "mouse";
        this.pointerId = options.pointerId ?? 1;
        this.isPrimary = options.isPrimary ?? true;
      }
    },
  );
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

function ControlledNamespaceSelect({
  onChange,
}: {
  onChange: (value: string) => void;
}) {
  const [value, setValue] = useState("creator");
  return (
    <NamespaceSelect
      value={value}
      onChange={(namespace) => {
        setValue(namespace);
        onChange(namespace);
      }}
    />
  );
}

it.each([
  { inputText: "c", optionName: "character", selectedValue: "character" },
  {
    inputText: "custom namespace",
    optionName: /custom namespace/,
    selectedValue: "custom namespace",
  },
])(
  "dismisses input focus after selecting $selectedValue without committing the old text on blur",
  async ({ inputText, optionName, selectedValue }) => {
    const onChange = vi.fn();
    render(<ControlledNamespaceSelect onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Namespace",
    });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: inputText } });
    const option = await screen.findByRole("option", { name: optionName });
    fireEvent.pointerDown(option, { pointerType: "touch" });
    fireEvent(
      option,
      new PointerEvent("click", {
        pointerType: "touch",
        bubbles: true,
        detail: 1,
      }),
    );

    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", {
          name: `Namespace suggestions: ${selectedValue}`,
        }),
      ),
    );
    expect(input.value).toBe(selectedValue);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(selectedValue);
  },
);

it("keeps input focus when committing typed text with Enter", async () => {
  const onChange = vi.fn();
  render(<ControlledNamespaceSelect onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "custom namespace" } });
  fireEvent.keyDown(input, { key: "Enter" });

  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe("custom namespace");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("custom namespace");
});

it("keeps input focus after choosing a suggestion with a mouse", async () => {
  const onChange = vi.fn();
  render(<ControlledNamespaceSelect onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "c" } });
  const option = await screen.findByRole("option", { name: "character" });
  fireEvent.pointerDown(option, { pointerType: "mouse" });
  fireEvent.click(option);

  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(document.activeElement).toBe(input);
  expect(input.value).toBe("character");
  expect(onChange).toHaveBeenCalledExactlyOnceWith("character");
});

it("links the input to its list and selects suggestions with arrow keys and Enter", async () => {
  const onChange = vi.fn();
  render(<ControlledNamespaceSelect onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "" } });
  const list = await screen.findByRole("listbox");
  expect(input.getAttribute("aria-controls")).toBe(list.id);
  expect(input.getAttribute("aria-expanded")).toBe("true");

  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  const option = screen.getByRole("option", { name: "character" });
  expect(input.getAttribute("aria-activedescendant")).toBe(option.id);
  expect(document.activeElement).toBe(input);
  fireEvent.keyDown(input, { key: "Enter" });

  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(input.value).toBe("character");
  expect(document.activeElement).toBe(input);
  expect(onChange).toHaveBeenCalledExactlyOnceWith("character");
});

it("dismisses with Escape without saving the draft or losing focus", async () => {
  const onChange = vi.fn();
  render(<ControlledNamespaceSelect onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "custom namespace" } });
  await screen.findByRole("listbox");
  fireEvent.keyDown(input, { key: "Escape" });

  await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
  expect(input.value).toBe("creator");
  expect(document.activeElement).toBe(input);
  expect(onChange).not.toHaveBeenCalled();
});

it.each(["keyboard", "mouse"] as const)(
  "commits on %s focus leaving the field without taking focus back",
  async (interaction) => {
    const onChange = vi.fn();
    render(
      <>
        <ControlledNamespaceSelect onChange={onChange} />
        <button>Next control</button>
      </>,
    );
    const input = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Namespace",
    });
    const next = screen.getByRole("button", { name: "Next control" });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: "custom namespace" } });
    if (interaction === "mouse")
      fireEvent.pointerDown(next, { pointerType: "mouse", button: 0 });
    act(() => next.focus());
    if (interaction === "mouse") fireEvent.click(next);

    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(document.activeElement).toBe(next);
    expect(onChange).toHaveBeenCalledExactlyOnceWith("custom namespace");
  },
);

it.each([
  { typed: " SERIES: ", expected: "series" },
  { typed: "Series:some tag", expected: "series" },
  { typed: "custom namespace:", expected: "custom namespace" },
])(
  "normalizes $typed to its namespace on commit",
  async ({ typed, expected }) => {
    const onChange = vi.fn();
    render(<ControlledNamespaceSelect onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>("combobox", {
      name: "Namespace",
    });
    act(() => input.focus());
    fireEvent.change(input, { target: { value: typed } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    expect(input.value).toBe(expected);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    expect(onChange).toHaveBeenCalledExactlyOnceWith(expected);
  },
);

it("offers unnamespaced with its color when configured suggestions cannot load", async () => {
  mocks.namespaceError = true;
  const onChange = vi.fn();
  render(
    <NamespaceSelect value="creator" onChange={onChange} includeUnnamespaced />,
  );
  const input = screen.getByRole("combobox", { name: "Namespace" });
  expect(await screen.findByText("Could not load namespaces.")).toBeTruthy();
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
  const input = screen.getByRole("combobox", { name: "Namespace" });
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
  const input = screen.getByRole("combobox", { name: "Namespace" });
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

it("commits an empty value instead of restoring the previous namespace", async () => {
  const onChange = vi.fn();
  render(<NamespaceSelect value="creator" onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
    name: "Namespace",
  });
  act(() => input.focus());
  fireEvent.change(input, { target: { value: "" } });
  act(() => input.blur());
  await waitFor(() => expect(onChange).toHaveBeenCalledExactlyOnceWith(""));
});

it.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])("does not commit a namespace during %s", async (_, keyboardEvent) => {
  const onChange = vi.fn();
  render(<NamespaceSelect value="creator" onChange={onChange} />);
  const input = screen.getByRole<HTMLInputElement>("combobox", {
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
