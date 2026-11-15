// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ThumbnailGalleryDisplaySettingsCard } from "./thumbnail-gallery-display-settings-card";
import { ResetAllAppearanceSettingsCard } from "./reset-all-appearance-settings-card";

const resets = vi.hoisted(() => ({ gallery: vi.fn(), interactions: vi.fn() }));

vi.mock("@/stores/gallery-settings-store", () => ({
  useGallerySettingsActions: () => ({ reset: resets.gallery }),
}));
vi.mock("@/stores/thumbnail-interaction-settings-store", () => ({
  useThumbnailInteractionSettingsActions: () => ({
    reset: resets.interactions,
  }),
}));
vi.mock("@/stores/file-viewer-settings-store", () => ({
  useFileViewerSettingsActions: () => ({ reset: vi.fn() }),
}));
vi.mock("@/stores/pages-settings-store", () => ({
  usePagesSettingsActions: () => ({ reset: vi.fn() }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useRatingsSettingsActions: () => ({ reset: vi.fn() }),
}));
vi.mock("@/stores/tags-settings-store", () => ({
  useTagsSettingsActions: () => ({ reset: vi.fn() }),
}));
vi.mock("@/stores/review-settings-store", () => ({
  useReviewSettingsActions: () => ({
    resetControlsSettings: vi.fn(),
    resetBindings: vi.fn(),
  }),
}));
vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueIsEmpty: () => true,
}));
vi.mock("@/components/settings/thumbnail-gallery-display-settings", () => ({
  THUMBNAIL_GALLERY_DISPLAY_SETTINGS_TITLE: "Thumbnail gallery",
  ThumbnailGalleryDisplaySettings: () => null,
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
});

test("includes interaction preferences in the all-appearance reset", () => {
  render(<ResetAllAppearanceSettingsCard />);
  fireEvent.click(
    screen.getByRole("button", { name: "Reset appearance settings" }),
  );
  expect(resets.gallery).toHaveBeenCalledOnce();
  expect(resets.interactions).toHaveBeenCalledOnce();
});
