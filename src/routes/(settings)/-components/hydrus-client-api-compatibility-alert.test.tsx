// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { HydrusClientApiCompatibilityAlert } from "./hydrus-client-api-compatibility-alert";

afterEach(cleanup);

test.each(["security", "feature"] as const)(
  "renders only the requested %s kind",
  (kind) => {
    render(<HydrusClientApiCompatibilityAlert apiVersion={92} kind={kind} />);

    expect(screen.getAllByRole("alert")).toHaveLength(1);
    if (kind === "security") {
      expect(
        screen.getByRole("alert", {
          name: "Hydrus security update required",
        }),
      ).toBeTruthy();
      expect(
        screen.queryByText(/Creating Hydrus pages from hyAway will not work/),
      ).toBeNull();
    } else {
      expect(
        screen.getByRole("alert", {
          name: "Hydrus is missing some hyAway features",
        }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("link", { name: "Read the v692 security notice" }),
      ).toBeNull();
    }
  },
);

test("keeps feature warnings in their declared order", () => {
  render(<HydrusClientApiCompatibilityAlert apiVersion={77} kind="feature" />);

  expect(
    screen
      .getAllByRole("listitem")
      .map((item) => item.querySelector("b")?.textContent),
  ).toEqual(["API <97", "API <93", "API <87", "API <83", "API <80", "API <78"]);
});

test("warns about remote page closing only below Client API 97", () => {
  const { rerender } = render(
    <HydrusClientApiCompatibilityAlert apiVersion={96} kind="feature" />,
  );

  expect(screen.getByRole("listitem").textContent).toContain(
    "Closing remote Hydrus pages from hyAway will not work.",
  );

  rerender(
    <HydrusClientApiCompatibilityAlert apiVersion={97} kind="feature" />,
  );
  expect(screen.queryByRole("alert")).toBeNull();
});
