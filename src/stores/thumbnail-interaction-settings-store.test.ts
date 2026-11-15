// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
const key = "hyaway-thumbnail-interaction-settings";
const defaultActions = [
  { id: "primary", trigger: "primary", action: { type: "open" } },
  { id: "secondary", trigger: "secondary", action: { type: "contextMenu" } },
];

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
    bindings: { actions: defaultActions },
  });
  act(() => {
    actions.setAction("primary", { type: "contextMenu" });
    actions.addAction({ type: "open" });
    actions.setAction("secondary", { type: "none" });
  });
  const persisted = JSON.parse(localStorage.getItem(key) ?? "{}").state;
  expect(persisted.activeProfileId).toBe("default");
  expect(Object.keys(persisted.profiles)).toEqual(["default"]);
  expect(persisted).not.toHaveProperty("actions");
  act(() => actions.reset());
  expect(profile.result.current.bindings).toEqual({
    actions: defaultActions,
  });
  expect(renderHook(store.useThumbnailSecondaryAction).result.current).toEqual({
    type: "contextMenu",
  });
});

test("preserves the committed right-click preference and starts action bindings at their defaults", async () => {
  localStorage.setItem(
    "hyaway-gallery-settings",
    JSON.stringify({
      version: 1,
      state: { enableContextMenu: false },
    }),
  );
  const store = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(store.useActiveThumbnailInteractionProfile).result.current
      .bindings,
  ).toEqual({
    actions: [
      defaultActions[0],
      { id: "secondary", trigger: "secondary", action: { type: "none" } },
    ],
  });
  expect(renderHook(store.useThumbnailSecondaryAction).result.current).toEqual({
    type: "none",
  });
  expect(
    JSON.parse(localStorage.getItem(key) ?? "{}").state.profiles.default
      .bindings,
  ).toEqual({
    actions: [
      defaultActions[0],
      { id: "secondary", trigger: "secondary", action: { type: "none" } },
    ],
  });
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
            actions: [
              {
                id: "primary",
                trigger: "primary",
                action: { type: "contextMenu" },
              },
              {
                id: "secondary",
                trigger: "secondary",
                action: { type: "none" },
              },
            ],
          },
        },
      },
    },
  });
  localStorage.setItem(key, saved);
  localStorage.setItem(
    "hyaway-gallery-settings",
    JSON.stringify({
      version: 1,
      state: {
        enableContextMenu: true,
      },
    }),
  );
  const store = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(store.useThumbnailPrimaryAction).result.current).toEqual({
    type: "contextMenu",
  });
  expect(renderHook(store.useThumbnailActionButtons).result.current).toEqual(
    [],
  );
  expect(localStorage.getItem(key)).toBe(saved);
});

test("retains the legacy source if writing the replacement preferences fails", async () => {
  const legacy = JSON.stringify({
    version: 1,
    state: {
      enableContextMenu: false,
    },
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

test("binding mutations target the active profile rather than hard-coding Default", async () => {
  const defaultProfile = {
    id: "default",
    name: "Default",
    bindings: { actions: defaultActions },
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
            bindings: { actions: defaultActions },
          },
        },
      },
    }),
  );
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => actions.addAction({ type: "open" }));
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}").state;
  expect(saved.profiles.default).toEqual(defaultProfile);
  expect(saved.profiles.other.bindings.actions).toHaveLength(3);
  expect(
    renderHook(store.useActiveThumbnailInteractionProfile).result.current.id,
  ).toBe("other");
});

test("fixed primary and secondary bindings can be edited but never removed", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  const bindings = renderHook(store.useThumbnailActionBindings);
  act(() => {
    actions.removeAction("primary");
    actions.removeAction("secondary");
    actions.setAction("secondary", { type: "none" });
    actions.addAction({ type: "open" });
  });
  expect(bindings.result.current).toHaveLength(3);
  expect(bindings.result.current[0].trigger).toBe("primary");
  expect(bindings.result.current[1]).toEqual({
    id: "secondary",
    trigger: "secondary",
    action: { type: "none" },
  });
  act(() => actions.removeAction(bindings.result.current[2].id));
  expect(bindings.result.current).toHaveLength(2);
});

test("does not cap configured buttons to their on-thumbnail capacity", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  const buttons = renderHook(store.useThumbnailActionButtons);
  act(() => {
    for (let index = 0; index < 50; index++)
      actions.addAction({ type: "open" });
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
    actions.setAction("primary", { type: "download" });
    actions.setAction("secondary", { type: "clearViews" });
    actions.addAction({ type: "ratings" });
  });
  expect(JSON.parse(localStorage.getItem(key) ?? "{}").version).toBe(0);
  expect(localStorage.getItem("hyaway-gallery-settings")).toBe(gallery);
  cleanup();
  vi.resetModules();
  const restored = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(restored.useThumbnailPrimaryAction).result.current).toEqual(
    { type: "download" },
  );
  expect(
    renderHook(restored.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "clearViews" });
  expect(
    renderHook(restored.useThumbnailActionButtons).result.current[0].action,
  ).toEqual({ type: "ratings" });
});

test("persists configured operations independently without changing binding identities", async () => {
  const store = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(store.useThumbnailInteractionSettingsActions)
    .result.current;
  act(() => {
    actions.setAction("primary", {
      type: "rating",
      operation: { type: "set", serviceKey: "likes", value: false },
    });
    actions.setAction("secondary", {
      type: "tag",
      operation: { type: "remove", serviceKey: "tags", tag: "reviewed" },
    });
    actions.addAction({
      type: "rating",
      operation: { type: "adjust", serviceKey: "count", delta: -1 },
    });
  });
  const saved = renderHook(store.useThumbnailActionBindings).result.current;
  expect(JSON.parse(localStorage.getItem(key) ?? "{}").version).toBe(0);
  cleanup();
  vi.resetModules();
  const restored = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(restored.useThumbnailActionBindings).result.current,
  ).toEqual(saved);
});
