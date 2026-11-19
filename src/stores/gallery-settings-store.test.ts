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
  const quick = await import("./quick-actions-store");
  expect(
    renderHook(interactions.useThumbnailPrimaryAction).result.current,
  ).toEqual({
    type: "open",
  });
  expect(renderHook(quick.useQuickActionButtons).result.current).toEqual([]);
  expect(
    renderHook(interactions.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(renderHook(store.useGalleryEnableHoverZoom).result.current).toBe(
    false,
  );
  expect(renderHook(store.useGalleryRenderQuality).result.current).toBe(72);
});

test("hydrates the display mode independently and resets it to overlay", async () => {
  localStorage.setItem(
    key,
    JSON.stringify({
      version: 1,
      state: {
        quickActionsDisplayMode: "footer-strip-combined",
        showFooter: false,
      },
    }),
  );
  const store = await import("./gallery-settings-store");
  const mode = renderHook(store.useGalleryQuickActionsDisplayMode);
  const actions = renderHook(store.useGallerySettingsActions).result.current;
  expect(mode.result.current).toBe("footer-strip-combined");
  act(() => actions.setQuickActionsDisplayMode("footer-below"));
  expect(mode.result.current).toBe("footer-below");
  expect(renderHook(store.useGalleryShowFooter).result.current).toBe(false);
  act(() => actions.reset());
  expect(mode.result.current).toBe("hover-overlay-bottom");
});

test("keeps interaction preferences independent of gallery persistence and reset", async () => {
  const store = await import("./gallery-settings-store");
  const interactions = await import("./thumbnail-interaction-settings-store");
  const quick = await import("./quick-actions-store");
  const actions = renderHook(
    interactions.useThumbnailInteractionSettingsActions,
  ).result.current;
  const galleryActions = renderHook(store.useGallerySettingsActions).result
    .current;
  const quickActions = renderHook(quick.useQuickActions).result.current;
  const primaryAction = renderHook(interactions.useThumbnailPrimaryAction);
  const buttons = renderHook(quick.useQuickActionButtons);

  act(() => {
    actions.setPrimaryAction({ type: "contextMenu" });
    quickActions.addButton({ type: "archive" });
    quickActions.addButton({ type: "open" });
  });
  expect(primaryAction.result.current).toEqual({ type: "contextMenu" });
  expect(buttons.result.current.map(({ action }) => action)).toEqual([
    { type: "archive" },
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
          primary: { type: "contextMenu" },
          secondary: { type: "contextMenu" },
        },
      },
    },
  });

  const [first, second] = buttons.result.current;
  act(() => quickActions.setButtonAction(first.id, { type: "open" }));
  expect(buttons.result.current[0]).toEqual({
    id: first.id,
    action: { type: "open" },
  });
  act(() => quickActions.removeButton(first.id));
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
  expect(buttons.result.current).toEqual([second]);
  act(() => quickActions.reset());
  expect(buttons.result.current).toEqual([]);
});

test("keeps hover zoom independent of interactive controls", async () => {
  const store = await import("./gallery-settings-store");
  const actions = renderHook(store.useGallerySettingsActions).result.current;
  const interactions = await import("./quick-actions-store");
  const interactionActions = renderHook(interactions.useQuickActions).result
    .current;
  const hoverZoom = renderHook(store.useGalleryEnableHoverZoom);
  const buttons = renderHook(interactions.useQuickActionButtons);
  expect(hoverZoom.result.current).toBe(true);

  act(() => interactionActions.addButton({ type: "archive" }));
  expect(hoverZoom.result.current).toBe(true);

  act(() => interactionActions.removeButton(buttons.result.current[0].id));
  expect(hoverZoom.result.current).toBe(true);
  act(() => {
    actions.setEnableHoverZoom(false);
    interactionActions.addButton({ type: "open" });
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
  const quick = await import("./quick-actions-store");
  expect(
    renderHook(interactions.useThumbnailPrimaryAction).result.current,
  ).toEqual({
    type: "open",
  });
  const buttons = renderHook(quick.useQuickActionButtons).result.current;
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
  const restored = await import("./quick-actions-store");
  expect(renderHook(restored.useQuickActionButtons).result.current).toEqual(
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
  const quick = await import("./quick-actions-store");
  expect(renderHook(store.useGalleryImageLoadMode).result.current).toBe(
    "original",
  );
  expect(
    renderHook(interactions.useThumbnailSecondaryAction).result.current,
  ).toEqual({ type: "contextMenu" });
  expect(renderHook(quick.useQuickActionButtons).result.current).toEqual([]);
});
