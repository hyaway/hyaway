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
import { afterEach, expect, test } from "vitest";
import { BindingProfileControls } from "./binding-profile-controls";

afterEach(cleanup);

test("focuses the profile name field after creating a profile", async () => {
  render(<BindingProfileControls />);

  fireEvent.click(screen.getByRole("button", { name: /^Actions for / }));
  fireEvent.click(await screen.findByRole("menuitem", { name: "New profile" }));

  const nameInput = await screen.findByRole("textbox", {
    name: "Profile name",
  });
  await waitFor(() => expect(document.activeElement).toBe(nameInput));
});
