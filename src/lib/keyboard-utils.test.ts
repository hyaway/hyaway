// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, expect, test } from "vitest";
import {
  isImeConfirmingEnter,
  isInOpenOverlay,
  shouldIgnoreKeyboardEvent,
} from "./keyboard-utils";

afterEach(() => {
  document.body.replaceChildren();
});

test.each([
  [{ key: "Enter", isComposing: true }, true],
  [{ key: "Enter", keyCode: 229 }, true],
  [{ key: "Enter", keyCode: 13 }, false],
  [{ key: "a", isComposing: true, keyCode: 229 }, false],
])("recognizes an IME-confirming Enter: %j", (init, expected) => {
  expect(isImeConfirmingEnter(new KeyboardEvent("keydown", init))).toBe(
    expected,
  );
});

test.each([
  "context-menu-content",
  "context-menu-sub-content",
  "sheet-content",
  "media-menu-content",
])("pauses global shortcuts while %s is open", (slot) => {
  const overlay = document.createElement("div");
  overlay.setAttribute("data-slot", slot);
  overlay.setAttribute("data-open", "");
  document.body.append(overlay);
  const shortcut = new KeyboardEvent("keydown", { key: "ArrowRight" });
  expect(isInOpenOverlay(document.body)).toBe(true);
  expect(shouldIgnoreKeyboardEvent(shortcut, { checkOverlays: true })).toBe(
    true,
  );

  overlay.remove();
  expect(isInOpenOverlay(document.body)).toBe(false);
  expect(shouldIgnoreKeyboardEvent(shortcut, { checkOverlays: true })).toBe(
    false,
  );
});
