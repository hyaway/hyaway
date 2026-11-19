// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "./drawer";

afterEach(cleanup);

test.each(["escape", "close button"])(
  "opens the Base UI drawer and restores focus after dismissal via %s",
  async (dismissal) => {
    render(
      <Drawer showSwipeHandle>
        <DrawerTrigger>Open drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Drawer settings</DrawerTitle>
          <DrawerDescription>Adjust your preferences.</DrawerDescription>
          <DrawerClose>Close drawer</DrawerClose>
        </DrawerContent>
      </Drawer>,
    );

    const trigger = screen.getByRole("button", { name: "Open drawer" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog", {
      name: "Drawer settings",
    });
    expect(dialog.getAttribute("aria-describedby")).toBe(
      within(dialog).getByText("Adjust your preferences.").id,
    );
    expect(document.body.contains(dialog)).toBe(true);

    const close = within(dialog).getByRole("button", {
      name: "Close drawer",
    });
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );

    if (dismissal === "escape") {
      fireEvent.keyDown(dialog, { key: "Escape" });
    } else {
      fireEvent.click(close);
    }

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  },
);
