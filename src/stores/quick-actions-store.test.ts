// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(cleanup);

test("persists an ordered, unlimited list independently of thumbnail bindings", async () => {
  const quick = await import("./quick-actions-store");
  const thumbnail = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(quick.useQuickActions).result.current;
  const buttons = renderHook(quick.useQuickActionButtons);
  const clickActions = renderHook(
    thumbnail.useThumbnailInteractionSettingsActions,
  ).result.current;
  act(() => {
    clickActions.setPrimaryAction({ type: "download" });
    for (let index = 0; index < 50; index++)
      actions.addButton({ type: "open" });
  });
  const [first, second] = buttons.result.current;
  expect(new Set(buttons.result.current.map(({ id }) => id)).size).toBe(50);
  act(() => {
    actions.setButtonAction(first.id, {
      type: "rating",
      operation: { type: "adjust", serviceKey: "count", delta: -1 },
    });
    actions.removeButton(second.id);
  });
  const saved = buttons.result.current;
  expect(saved).toHaveLength(49);
  expect(saved[0].id).toBe(first.id);
  expect(
    JSON.parse(localStorage.getItem("hyaway-quick-actions") ?? "{}").state,
  ).not.toHaveProperty("actions");
  act(() => clickActions.reset());
  expect(buttons.result.current).toEqual(saved);
  cleanup();
  vi.resetModules();
  const restored = await import("./quick-actions-store");
  expect(renderHook(restored.useQuickActionButtons).result.current).toEqual(
    saved,
  );
  const restoredActions = renderHook(restored.useQuickActions).result.current;
  act(() => restoredActions.reset());
  expect(renderHook(restored.useQuickActionButtons).result.current).toEqual([]);
});

test("does not copy old thumbnail button preferences", async () => {
  const old = JSON.stringify({
    state: {
      activeProfileId: "default",
      profiles: {
        default: {
          id: "default",
          name: "Default",
          bindings: {
            primary: { type: "open" },
            secondary: { type: "contextMenu" },
            buttons: [{ id: "old", action: { type: "archive" } }],
          },
        },
      },
    },
    version: 0,
  });
  localStorage.setItem("hyaway-thumbnail-interaction-settings", old);
  const read = vi.spyOn(Storage.prototype, "getItem");
  const store = await import("./quick-actions-store");
  expect(renderHook(store.useQuickActionButtons).result.current).toEqual([]);
  expect(read.mock.calls.map(([key]) => key)).toEqual(["hyaway-quick-actions"]);
  expect(localStorage.getItem("hyaway-thumbnail-interaction-settings")).toBe(
    old,
  );
  read.mockRestore();
});

test("reorders by stable ID in both directions and persists action configuration", async () => {
  const store = await import("./quick-actions-store");
  const actions = renderHook(store.useQuickActions).result.current;
  const buttons = renderHook(store.useQuickActionButtons);
  act(() => {
    actions.addButton({ type: "archive" });
    actions.addButton({ type: "tagSearch", namespace: "creator" });
    actions.addButton({ type: "download" });
  });
  const [first, second, third] = buttons.result.current;
  act(() => actions.moveButton(first.id, 2));
  expect(buttons.result.current).toEqual([second, third, first]);
  act(() => actions.moveButton(first.id, 0));
  expect(buttons.result.current).toEqual([first, second, third]);
  act(() => actions.moveButton(second.id, 0));
  cleanup();
  vi.resetModules();
  const restored = await import("./quick-actions-store");
  expect(renderHook(restored.useQuickActionButtons).result.current).toEqual([
    second,
    first,
    third,
  ]);
});

test("rejects invalid reorders without changing the list", async () => {
  const store = await import("./quick-actions-store");
  const actions = renderHook(store.useQuickActions).result.current;
  const buttons = renderHook(store.useQuickActionButtons);
  act(() => actions.addButton({ type: "archive" }));
  const original = buttons.result.current;
  for (const index of [-1, 1, 0.5, NaN])
    expect(() => actions.moveButton(original[0].id, index)).toThrow(RangeError);
  expect(() => actions.moveButton("missing", 0)).toThrow(RangeError);
  expect(buttons.result.current).toBe(original);
  act(() => actions.moveButton(original[0].id, 0));
  expect(buttons.result.current).toBe(original);
});

test("quick-action edits target the active profile independently of thumbnail profiles", async () => {
  localStorage.setItem(
    "hyaway-quick-actions",
    JSON.stringify({
      state: {
        activeProfileId: "other",
        profiles: {
          default: { id: "default", name: "Default", buttons: [] },
          other: { id: "other", name: "Other", buttons: [] },
        },
      },
      version: 0,
    }),
  );
  const store = await import("./quick-actions-store");
  const actions = renderHook(store.useQuickActions).result.current;
  act(() => actions.addButton({ type: "archive" }));
  const state = JSON.parse(
    localStorage.getItem("hyaway-quick-actions") ?? "{}",
  ).state;
  expect(state.profiles.default.buttons).toEqual([]);
  expect(state.profiles.other.buttons).toHaveLength(1);
  expect(renderHook(store.useQuickActionButtons).result.current).toEqual(
    state.profiles.other.buttons,
  );
});
