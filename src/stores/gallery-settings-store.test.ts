// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
const key = "hyaway-gallery-settings";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(cleanup);

test("adds interaction defaults without changing existing thumbnail preferences", async () => {
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      state: {
        enableContextMenu: false,
        enableHoverZoom: false,
        renderQuality: 72,
      },
    }),
  );
  const store = await import("./gallery-settings-store");
  const interactions = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(interactions.useThumbnailPrimaryAction).result.current,
  ).toEqual({
    type: "open",
  });
  expect(
    renderHook(interactions.useThumbnailActionButtons).result.current,
  ).toEqual([]);
  expect(
    renderHook(interactions.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(renderHook(store.useGalleryEnableHoverZoom).result.current).toBe(
    false,
  );
  expect(renderHook(store.useGalleryRenderQuality).result.current).toBe(72);
});

test("keeps interaction preferences independent of gallery persistence and reset", async () => {
  const store = await import("./gallery-settings-store");
  const interactions = await import("./thumbnail-interaction-settings-store");
  const actions = renderHook(
    interactions.useThumbnailInteractionSettingsActions,
  ).result.current;
  const galleryActions = renderHook(store.useGallerySettingsActions).result
    .current;
  const primaryAction = renderHook(interactions.useThumbnailPrimaryAction);
  const buttons = renderHook(interactions.useThumbnailActionButtons);

  act(() => {
    actions.setAction("primary", { type: "contextMenu" });
    actions.addAction({ type: "contextMenu" });
    actions.addAction({ type: "open" });
  });
  expect(primaryAction.result.current).toEqual({ type: "contextMenu" });
  expect(buttons.result.current.map(({ action }) => action)).toEqual([
    { type: "contextMenu" },
    { type: "open" },
  ]);
  expect(new Set(buttons.result.current.map(({ id }) => id)).size).toBe(2);
  expect(
    JSON.parse(
      localStorage.getItem("hyaway-thumbnail-interaction-settings") ?? "{}",
    ).state,
  ).toMatchObject({
    activeProfileId: "default",
    profiles: {
      default: {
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
              action: { type: "contextMenu" },
            },
            ...buttons.result.current,
          ],
        },
      },
    },
  });

  const [first, second] = buttons.result.current;
  act(() => actions.setAction(first.id, { type: "open" }));
  expect(buttons.result.current[0]).toEqual({
    id: first.id,
    trigger: "button",
    action: { type: "open" },
  });
  act(() => actions.removeAction(first.id));
  expect(buttons.result.current).toEqual([second]);
  expect(primaryAction.result.current).toEqual({ type: "contextMenu" });
  act(() => galleryActions.reset());
  expect(primaryAction.result.current).toEqual({ type: "contextMenu" });
  expect(buttons.result.current).toEqual([second]);
  expect(
    JSON.parse(localStorage.getItem(key) ?? "{}").state,
  ).not.toHaveProperty("thumbnailActions");

  act(() => actions.reset());
  expect(primaryAction.result.current).toEqual({ type: "open" });
  expect(buttons.result.current).toEqual([]);
});

test("keeps hover zoom independent of interactive controls", async () => {
  const store = await import("./gallery-settings-store");
  const actions = renderHook(store.useGallerySettingsActions).result.current;
  const interactions = await import("./thumbnail-interaction-settings-store");
  const interactionActions = renderHook(
    interactions.useThumbnailInteractionSettingsActions,
  ).result.current;
  const hoverZoom = renderHook(store.useGalleryEnableHoverZoom);
  const buttons = renderHook(interactions.useThumbnailActionButtons);
  expect(hoverZoom.result.current).toBe(true);

  act(() => interactionActions.addAction({ type: "contextMenu" }));
  expect(hoverZoom.result.current).toBe(true);

  act(() => interactionActions.removeAction(buttons.result.current[0].id));
  expect(hoverZoom.result.current).toBe(true);
  act(() => {
    actions.setEnableHoverZoom(false);
    interactionActions.addAction({ type: "open" });
  });
  expect(hoverZoom.result.current).toBe(false);
});

test("gallery preferences do not initialize interaction preferences", async () => {
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      state: {
        enableContextMenu: false,
        renderQuality: 72,
      },
    }),
  );
  const store = await import("./gallery-settings-store");
  const interactions = await import("./thumbnail-interaction-settings-store");
  expect(
    renderHook(interactions.useThumbnailPrimaryAction).result.current,
  ).toEqual({
    type: "open",
  });
  const buttons = renderHook(interactions.useThumbnailActionButtons).result
    .current;
  expect(buttons).toEqual([]);
  expect(
    renderHook(interactions.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
  expect(saved.version).toBe(1);
  expect(saved.state.enableContextMenu).toBe(false);
  expect(saved.state.renderQuality).toBe(72);
  expect(renderHook(store.useGalleryRenderQuality).result.current).toBe(72);

  cleanup();
  vi.resetModules();
  const restored = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(restored.useThumbnailActionButtons).result.current).toEqual(
    buttons,
  );
});

test("retains the original image-loading migration for version-zero settings", async () => {
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 0,
      state: { loadFullSizeImages: true, enableContextMenu: false },
    }),
  );
  const store = await import("./gallery-settings-store");
  const interactions = await import("./thumbnail-interaction-settings-store");
  expect(renderHook(store.useGalleryImageLoadMode).result.current).toBe(
    "original",
  );
  expect(
    renderHook(interactions.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(
    renderHook(interactions.useThumbnailActionButtons).result.current,
  ).toEqual([]);
});
