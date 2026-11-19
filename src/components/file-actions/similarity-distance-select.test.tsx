// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SimilarityDistanceSelect } from "./similarity-distance-select";

afterEach(cleanup);

test("shows preset labels or Custom for other valid distances", () => {
  render(<Harness />);
  expect(screen.getByText("Similar")).toBeTruthy();
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: "2" } });
  expect(screen.getByText("Very similar")).toBeTruthy();
  expect(screen.queryByText("Similar")).toBeNull();
  fireEvent.change(input, { target: { value: "6" } });
  expect(screen.queryByText("Very similar")).toBeNull();
  expect(screen.getByText("Custom")).toBeTruthy();
  expect((input as HTMLInputElement).value).toBe("6");
  fireEvent.change(input, { target: { value: "" } });
  expect(screen.queryByText("Custom")).toBeNull();
});

function Harness() {
  const [value, setValue] = useState("4");
  return (
    <>
      <SimilarityDistanceSelect value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

test("commits a custom distance with Enter and follows external value changes", () => {
  const onChange = () => {};
  const { rerender } = render(
    <SimilarityDistanceSelect value="4" onChange={onChange} />,
  );
  rerender(<SimilarityDistanceSelect value="8" onChange={onChange} />);
  expect(screen.getByRole<HTMLInputElement>("combobox").value).toBe("8");
  cleanup();

  render(<Harness />);
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: "6" } });
  expect(screen.getByRole("status").textContent).toBe("4");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("status").textContent).toBe("6");
});

test("selects a preset with the keyboard and keeps the numeric field value", async () => {
  render(<Harness />);
  const input = screen.getByRole("combobox");
  fireEvent.focus(input);
  await screen.findByRole("option", { name: "Exact match (0)" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("status").textContent).toBe("0");
  expect((input as HTMLInputElement).value).toBe("0");
});

test.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])("does not commit a custom distance during %s", (_, keyboardEvent) => {
  render(<Harness />);
  const input = screen.getByRole<HTMLInputElement>("combobox");
  fireEvent.change(input, { target: { value: "6" } });

  fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

  expect(screen.getByRole("status").textContent).toBe("4");
  expect(input.value).toBe("6");

  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByRole("status").textContent).toBe("6");
});

test("still commits a custom distance on blur", () => {
  render(<Harness />);
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: "6" } });
  fireEvent.blur(input);
  expect(screen.getByRole("status").textContent).toBe("6");
});

test.each([
  ["active composition", { isComposing: true, keyCode: 13 }],
  ["Safari composition confirmation", { isComposing: false, keyCode: 229 }],
])(
  "does not select a highlighted preset during %s",
  async (_, keyboardEvent) => {
    render(<Harness />);
    const input = screen.getByRole<HTMLInputElement>("combobox");
    fireEvent.focus(input);
    await screen.findByRole("option", { name: "Exact match (0)" });
    fireEvent.keyDown(input, { key: "ArrowDown" });

    fireEvent.keyDown(input, { key: "Enter", ...keyboardEvent });

    expect(screen.getByRole("status", { hidden: true }).textContent).toBe("4");
    expect(input.value).toBe("4");
    expect(screen.getByRole("listbox")).toBeTruthy();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("status").textContent).toBe("0");
  },
);
