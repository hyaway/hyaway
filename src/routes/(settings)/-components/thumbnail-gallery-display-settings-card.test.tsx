// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ThumbnailGalleryDisplaySettingsCard } from "./thumbnail-gallery-display-settings-card";
import { QuickActionsSettingsCard } from "./quick-actions-settings-card";

const resets = vi.hoisted(() => ({
  gallery: vi.fn(),
  interactions: vi.fn(),
  quick: vi.fn(),
}));

vi.mock("@/stores/gallery-settings-store", () => ({
  useGallerySettingsActions: () => ({ reset: resets.gallery }),
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailInteractionSettingsActions: () => ({
    reset: resets.interactions,
  }),
}));
vi.mock("@/stores/quick-actions-store", () => ({
  useQuickActions: () => ({ reset: resets.quick }),
}));
vi.mock("@/components/settings/thumbnail-gallery-display-settings", () => ({
  THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE: "Thumbnail gallery",
  ThumbnailGalleryDisplaySettings: () => null,
}));
vi.mock("@/components/settings/quick-actions-settings", () => ({
  QUICK_ACTIONS_SETTINGS_TITLE: "Quick actions",
  QuickActionsSettings: () => null,
}));
vi.mock("@/components/settings/settings-ui", () => ({
  SettingsCardTitle: ({ children }: { children: React.ReactNode }) => (
    <h2>{children}</h2>
  ),
  SettingsResetButton: ({ onReset }: { onReset: () => void }) => (
    <button onClick={onReset}>Reset</button>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

test("resets display and interaction preferences from the thumbnail settings card", () => {
  render(<ThumbnailGalleryDisplaySettingsCard />);
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(resets.gallery).toHaveBeenCalledOnce();
  expect(resets.interactions).toHaveBeenCalledOnce();
  expect(resets.quick).not.toHaveBeenCalled();
});

test("resets quick actions independently from thumbnail settings", () => {
  render(<QuickActionsSettingsCard />);
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(resets.quick).toHaveBeenCalledOnce();
  expect(resets.gallery).not.toHaveBeenCalled();
  expect(resets.interactions).not.toHaveBeenCalled();
});
