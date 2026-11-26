// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { FileStateOverlay } from "./file-state-overlay";

afterEach(cleanup);

test.each([
  {
    state: "inbox",
    data: { is_inbox: true, is_trashed: false, is_deleted: false },
    labels: ["In inbox"],
  },
  {
    state: "trashed inbox file",
    data: { is_inbox: true, is_trashed: true, is_deleted: true },
    labels: ["In inbox", "Trashed"],
  },
  {
    state: "permanently deleted",
    data: { is_inbox: false, is_trashed: false, is_deleted: true },
    labels: ["Permanently deleted"],
  },
  {
    state: "archived",
    data: { is_inbox: false, is_trashed: false, is_deleted: false },
    labels: [],
  },
])("shows the matching status icons for $state", ({ data, labels }) => {
  const { container } = render(<FileStateOverlay data={data} />);

  expect(
    screen.queryAllByRole("img").map((icon) => icon.getAttribute("aria-label")),
  ).toEqual(labels);
  if (labels.length === 0) {
    expect(container.firstChild).toBeNull();
  }
});

test("updates the icons when file state changes", () => {
  const { rerender } = render(<FileStateOverlay data={{ is_inbox: true }} />);
  expect(screen.getByRole("img", { name: "In inbox" })).toBeTruthy();

  rerender(<FileStateOverlay data={{ is_inbox: false, is_trashed: true }} />);
  expect(screen.queryByRole("img", { name: "In inbox" })).toBeNull();
  expect(screen.getByRole("img", { name: "Trashed" })).toBeTruthy();
});
