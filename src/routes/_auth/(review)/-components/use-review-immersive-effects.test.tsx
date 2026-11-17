// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useReviewImmersiveEffects } from "./use-review-immersive-effects";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui-primitives/sheet";

const setImmersiveMode = vi.fn();
vi.mock("@/stores/review-settings-store", () => ({
  useReviewImmersiveMode: () => true,
  useReviewSettingsActions: () => ({ setImmersiveMode }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("lets the sidebar drawer handle Escape before leaving immersive Review", async () => {
  const onOpenChange = vi.fn();
  renderHook(useReviewImmersiveEffects);
  render(
    <Sheet open onOpenChange={onOpenChange}>
      <SheetContent
        data-slot="sidebar"
        data-sidebar="sidebar"
        data-mobile="true"
      >
        <SheetTitle>File tags</SheetTitle>
        <SheetDescription>Current file tags</SheetDescription>
      </SheetContent>
    </Sheet>,
  );
  fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
  expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything());
  expect(setImmersiveMode).not.toHaveBeenCalled();
});

test("still exits immersive Review on Escape without an open overlay", () => {
  renderHook(useReviewImmersiveEffects);
  fireEvent.keyDown(window, { key: "Escape" });
  expect(setImmersiveMode).toHaveBeenCalledExactlyOnceWith(false);
});
