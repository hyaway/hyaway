// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import { resolveThumbnailGalleryCommand } from "./thumbnail-gallery-interactions";

describe("resolveThumbnailGalleryCommand", () => {
  it.each([
    ["ArrowLeft", "focusLeft"],
    ["ArrowRight", "focusRight"],
    ["ArrowUp", "focusUp"],
    ["ArrowDown", "focusDown"],
    ["Home", "focusFirst"],
    ["End", "focusLast"],
    ["PageUp", "focusPageUp"],
    ["PageDown", "focusPageDown"],
  ] as const)("resolves %s to %s", (key, command) => {
    expect(resolveThumbnailGalleryCommand({ key })).toBe(command);
  });

  it("identifies Enter while leaving native anchor activation to the adapter", () => {
    expect(resolveThumbnailGalleryCommand({ key: "Enter" })).toBe(
      "openFocused",
    );
  });

  it.each([
    [{ key: "ContextMenu" }, "openContextMenu"],
    [{ key: "F10", shiftKey: true }, "openContextMenu"],
  ] as const)("resolves context-menu binding %#", (input, command) => {
    expect(resolveThumbnailGalleryCommand(input)).toBe(command);
  });

  it.each([
    { key: "ArrowLeft", altKey: true },
    { key: "ArrowRight", ctrlKey: true },
    { key: "Home", metaKey: true },
    { key: "Enter", shiftKey: true },
    { key: "F10" },
    { key: "F10", shiftKey: true, ctrlKey: true },
  ])("rejects unsupported modified binding %#", (input) => {
    expect(resolveThumbnailGalleryCommand(input)).toBeNull();
  });

  it("rejects unrelated keys", () => {
    expect(resolveThumbnailGalleryCommand({ key: " " })).toBeNull();
  });
});
