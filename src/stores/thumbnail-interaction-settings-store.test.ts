// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
const key = "hyaway-thumbnail-interaction-settings";
const defaultBindings = {
  primary: { type: "open" },
  secondary: { type: "contextMenu" },
  buttons: [],
};

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("starts and resets on one Default profile while keeping runtime actions out of persistence", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const profile = renderHook(store.useActiveThumbnailInteractionProfile);
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  expect(profile.result.current).toEqual({
    id: "default",
    name: "Default",
    bindings: defaultBindings,
  });
  act(() => {
    actions.setPrimaryAction({ type: "contextMenu" });
    actions.addButton({ type: "open" });
    actions.setSecondaryAction({ type: "none" });
  });
  const persisted = JSON.parse(localStorage.getItem(key) ?? "{}").state;
  expect(persisted.activeProfileId).toBe("default");
  expect(Object.keys(persisted.profiles)).toEqual(["default"]);
  expect(persisted).not.toHaveProperty("actions");
  act(() => actions.reset());
  expect(profile.result.current.bindings).toEqual(defaultBindings);
  expect(renderHook(store.useThumbnailSecondaryAction).result.current).toEqual({
    type: "contextMenu",
  });
});

test("initializes its own defaults without reading or copying gallery preferences", async () => {
  localStorage.setItem(
    "hyaway-gallery-settings",
    JSON.stringify({
      version: 1,
      state: { enableContextMenu: false },
    }),
  );
  const read = vi.spyOn(Storage.prototype, "getItem");
  const write = vi.spyOn(Storage.prototype, "setItem");
  const store = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(store.useActiveThumbnailInteractionProfile).result.current
      .bindings,
  ).toEqual(defaultBindings);
  expect(renderHook(store.useThumbnailSecondaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  expect(read.mock.calls.map(([name]) => name)).toEqual([key]);
  expect(write).not.toHaveBeenCalled();
});

test("never overwrites independent preferences with stale gallery values", async () => {
  const saved = JSON.stringify({
    version: 0,
    state: {
      activeProfileId: "default",
      profiles: {
        default: {
          id: "default",
          name: "Default",
          bindings: {
            primary: { type: "contextMenu" },
            secondary: { type: "none" },
            buttons: [],
          },
        },
      },
    },
  });
  localStorage.setItem(key, saved);
  const gallery = JSON.stringify({
    version: 1,
    state: { enableContextMenu: true },
  });
  localStorage.setItem("hyaway-gallery-settings", gallery);
  const store = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(store.useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  expect(renderHook(store.useThumbnailActionButtons).result.current).toEqual(
    [],
  );
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(gallery);
  expect(localStorage.getItem(key)).toBe(saved);
});

test("binding mutations target the active profile rather than hard-coding Default", async () => {
  const defaultProfile = {
    id: "default",
    name: "Default",
    bindings: defaultBindings,
  };
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 0,
      state: {
        activeProfileId: "other",
        profiles: {
          default: defaultProfile,
          other: {
            id: "other",
            name: "Other",
            bindings: defaultBindings,
          },
        },
      },
    }),
  );
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => actions.addButton({ type: "open" }));
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}").state;
  expect(saved.profiles.default).toEqual({
    id: "default",
    name: "Default",
    bindings: defaultBindings,
  });
  expect(saved.profiles.other.bindings.buttons).toHaveLength(1);
  expect(
    renderHook(store.useActiveThumbnailInteractionProfile).result.current.id,
  ).toBe("other");
});

test("primary, secondary, and button bindings are independent", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  const bindings = renderHook(store.useThumbnailActionBindings);
  act(() => {
    actions.setSecondaryAction({ type: "none" });
    actions.addButton({ type: "open" });
  });
  expect(bindings.result.current.primary).toEqual({ type: "open" });
  expect(bindings.result.current.secondary).toEqual({ type: "none" });
  expect(bindings.result.current.buttons).toHaveLength(1);
  act(() => actions.removeButton(bindings.result.current.buttons[0].id));
  expect(bindings.result.current.buttons).toHaveLength(0);
  expect(bindings.result.current.secondary).toEqual({ type: "none" });
});

test("does not cap configured buttons to their on-thumbnail capacity", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  const buttons = renderHook(store.useThumbnailActionButtons);
  act(() => {
    for (let index = 0; index < 50; index++)
      actions.addButton({ type: "open" });
  });
  expect(buttons.result.current).toHaveLength(50);
  expect(new Set(buttons.result.current.map(({ id }) => id)).size).toBe(50);
});

test("persists new command choices without migrating or changing the gallery store", async () => {
  const gallery = JSON.stringify({
    version: 1,
    state: { enableContextMenu: true, renderQuality: 72 },
  });
  localStorage.setItem("hyaway-gallery-settings", gallery);
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => {
    actions.setPrimaryAction({ type: "download" });
    actions.setSecondaryAction({ type: "contextMenu" });
    actions.addButton({ type: "rating" });
  });
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(gallery);
  cleanup();
  vi.resetModules();
  const restored = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(restored.useThumbnailPrimaryAction).result.current).toEqual(
    { type: "download" },
  );
  expect(
    renderHook(restored.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(
    renderHook(restored.useThumbnailActionButtons).result.current[0].action,
  ).toEqual({ type: "rating" });
});

test("persists configured operations independently without changing binding identities", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => {
    actions.setPrimaryAction({
      type: "rating",
      operation: { type: "set", serviceKey: "likes", value: false },
    });
    actions.setSecondaryAction({
      type: "tag",
      operation: { type: "remove", serviceKey: "tags", tag: "reviewed" },
    });
    actions.addButton({
      type: "rating",
      operation: { type: "adjust", serviceKey: "count", delta: -1 },
    });
  });
  const saved = renderHook(store.useThumbnailActionBindings).result.current;
  cleanup();
  vi.resetModules();
  const restored = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(restored.useThumbnailActionBindings).result.current,
  ).toEqual(saved);
});
