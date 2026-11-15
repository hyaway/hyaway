// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
const key = "hyaway-thumbnail-interaction-settings";
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("edits and resets the fixed primary and secondary bindings independently", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const primary = renderHook(store.useThumbnailPrimaryAction);
  const secondary = renderHook(store.useThumbnailSecondaryAction);
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => {
    actions.setAction("primary", { type: "contextMenu" });
    actions.setAction("secondary", { type: "none" });
  });
  expect(primary.result.current).toEqual({ type: "contextMenu" });
  expect(secondary.result.current).toEqual({ type: "none" });
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
  expect(saved.version).toBe(0);
  expect(saved.state).not.toHaveProperty("actions");
  expect(saved.state.profiles.default.bindings.actions).toHaveLength(2);
  act(() => actions.reset());
  expect(primary.result.current).toEqual({ type: "open" });
  expect(secondary.result.current).toEqual({ type: "contextMenu" });
});

test("copies the committed right-click preference without rewriting gallery storage", async () => {
  const legacy = JSON.stringify({
    version: 1,
    state: { enableContextMenu: false, renderQuality: 72 },
  });
  localStorage.setItem("hyaway-gallery-settings", legacy);
  const store = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(store.useThumbnailSecondaryAction).result.current).toEqual({
    type: "none",
  });
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(legacy);
});

test("independent bindings take precedence over the legacy preference", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => actions.setAction("primary", { type: "none" }));
  const saved = localStorage.getItem(key);
  localStorage.setItem(
    "hyaway-gallery-settings",
    JSON.stringify({ version: 1, state: { enableContextMenu: false } }),
  );
  vi.resetModules();
  const reloaded = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(reloaded.useThumbnailPrimaryAction).result.current).toEqual(
    { type: "none" },
  );
  expect(
    renderHook(reloaded.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(localStorage.getItem(key)).toBe(saved);
});

test("reports a failed preference copy and retains its source", async () => {
  const legacy = JSON.stringify({
    version: 1,
    state: { enableContextMenu: false },
  });
  localStorage.setItem("hyaway-gallery-settings", legacy);
  const write = Storage.prototype.setItem;
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    name,
    value,
  ) {
    if (name === key)
      throw new DOMException("Storage full", "QuotaExceededError");
    write.call(this, name, value);
  });
  await expect(
    import("./thumbnail-interaction-settings-store"),
  ).rejects.toThrow("Storage full");
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(legacy);
});
