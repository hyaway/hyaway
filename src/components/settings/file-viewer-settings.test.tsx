// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import {
  useFileViewerSettingsActions,
  useInitialPreviewQuality,
  useMediaStartLooped,
  useResizeInitialImage,
} from "@/stores/file-viewer-settings-store";
import {
  useReviewImmersiveMode,
  useReviewSettingsActions,
} from "@/stores/review-settings-store";
import { FileViewerSettings } from "./file-viewer-settings";

beforeEach(() => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.reset());
});
afterEach(cleanup);

test("groups preview loading with image background settings using standard fields", () => {
  render(<FileViewerSettings defaultSections="all" openMultiple />);
  const resizeSwitch = screen.getByRole("switch", {
    name: "Ask Hydrus to resize preview image to fit screen",
  });
  const expandedSwitch = screen.getByRole("switch", {
    name: "Open images expanded",
  });
  expect(resizeSwitch.parentElement?.className).toBe(
    expandedSwitch.parentElement?.className,
  );
  const qualitySection = resizeSwitch.closest('[data-slot="accordion-item"]');
  expect(qualitySection).not.toBe(
    expandedSwitch.closest('[data-slot="accordion-item"]'),
  );
  expect(qualitySection?.textContent).toContain("Preview loading");
  expect(qualitySection?.textContent).toContain("Resized image quality");
  expect(resizeSwitch.getAttribute("aria-checked")).toBe("true");
  expect(screen.getByText("Resized image quality")).toBeTruthy();
  expect(screen.getByText("95")).toBeTruthy();
  expect(
    screen.getByText("Expand or zoom in to load more detail automatically."),
  ).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(screen.queryByText("Optimize images over")).toBeNull();
});

test("shows the maximum quality as 100 without replacing it with a label", () => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.setInitialPreviewQuality(100));
  render(<FileViewerSettings defaultSections="all" openMultiple />);
  expect(screen.getByText("100")).toBeTruthy();
  expect(screen.queryByText("Lossless")).toBeNull();
});

test("hides quality while disabled and retains the chosen value", () => {
  const actions = renderHook(useFileViewerSettingsActions).result.current;
  act(() => actions.setInitialPreviewQuality(72));
  render(<FileViewerSettings defaultSections="all" openMultiple />);
  const resizeSwitch = screen.getByRole("switch", {
    name: "Ask Hydrus to resize preview image to fit screen",
  });
  expect(screen.getByText("72")).toBeTruthy();
  fireEvent.click(resizeSwitch);
  expect(renderHook(useResizeInitialImage).result.current).toBe(false);
  expect(screen.queryByText("Resized image quality")).toBeNull();
  expect(screen.queryByText("Loads the original image.")).toBeNull();
  expect(
    screen.queryByText("Expand or zoom in to load more detail automatically."),
  ).toBeNull();
  expect(renderHook(useInitialPreviewQuality).result.current).toBe(72);
  fireEvent.click(resizeSwitch);
  expect(screen.getByText("72")).toBeTruthy();
});

test("keeps background and preview loading together under Image", () => {
  render(<FileViewerSettings />);
  fireEvent.click(screen.getByRole("button", { name: "Image" }));
  expect(
    screen.getByRole("switch", {
      name: "Ask Hydrus to resize preview image to fit screen",
    }),
  ).toBeTruthy();
  expect(screen.getByText("Resized image quality")).toBeTruthy();
  expect(
    screen.queryByRole("switch", { name: "Open images expanded" }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Image quality" })).toBeNull();
});

test("groups expanded settings under Display without Review mode on file pages", () => {
  render(<FileViewerSettings defaultSections="all" openMultiple />);
  const image = screen.getByRole("switch", { name: "Open images expanded" });
  const video = screen.getByRole("switch", { name: "Open videos expanded" });
  expect(image.closest('[data-slot="accordion-item"]')).toBe(
    video.closest('[data-slot="accordion-item"]'),
  );
  expect(screen.queryByText("Review display mode")).toBeNull();
});

test.each([
  ["image/jpeg", "Image", "Video & Audio"],
  ["video/mp4", "Video & Audio", "Image"],
  ["audio/mpeg", "Video & Audio", "Image"],
])("opens %s settings for the current media type", (mimeType, open, closed) => {
  render(<FileViewerSettings defaultSections="default" mimeType={mimeType} />);
  expect(
    screen.getByRole("button", { name: open }).getAttribute("aria-expanded"),
  ).toBe("true");
  expect(
    screen.getByRole("button", { name: closed }).getAttribute("aria-expanded"),
  ).toBe("false");
});

test("includes loading controls when used in Review without expanded-image controls", () => {
  render(
    <FileViewerSettings
      defaultSections="all"
      openMultiple
      hideExpandedSettings
      showReviewDisplayMode
    />,
  );
  expect(
    screen.getByRole("switch", {
      name: "Ask Hydrus to resize preview image to fit screen",
    }),
  ).toBeTruthy();
  expect(screen.getByText("Resized image quality")).toBeTruthy();
  expect(screen.queryByText("Open images expanded")).toBeNull();
  expect(screen.queryByText("Open videos expanded")).toBeNull();
  expect(screen.getByText("Review display mode")).toBeTruthy();
  expect(
    screen.getByRole("switch", { name: "Start automatically" }),
  ).toBeTruthy();
  expect(screen.getByRole("switch", { name: "Loop by default" })).toBeTruthy();
});

test("toggles loop by default under Video & Audio", () => {
  render(<FileViewerSettings defaultSections="all" openMultiple />);
  const loopSwitch = screen.getByRole("switch", { name: "Loop by default" });
  expect(loopSwitch.getAttribute("aria-checked")).toBe("true");
  expect(renderHook(useMediaStartLooped).result.current).toBe(true);
  fireEvent.click(loopSwitch);
  expect(loopSwitch.getAttribute("aria-checked")).toBe("false");
  expect(renderHook(useMediaStartLooped).result.current).toBe(false);
});

test("changes Review display mode without changing the viewer reset scope", () => {
  const review = renderHook(useReviewSettingsActions).result.current;
  const viewer = renderHook(useFileViewerSettingsActions).result.current;
  act(() => review.setImmersiveMode(false));
  render(
    <FileViewerSettings
      defaultSections="all"
      openMultiple
      showReviewDisplayMode
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "Theater" }));
  expect(renderHook(useReviewImmersiveMode).result.current).toBe(true);
  act(() => viewer.reset());
  expect(renderHook(useReviewImmersiveMode).result.current).toBe(true);
  act(() => review.resetDataSettings());
  expect(renderHook(useReviewImmersiveMode).result.current).toBe(false);
});

test("keeps prefixed settings instances synchronized without duplicate IDs", () => {
  const { container } = render(
    <>
      <FileViewerSettings defaultSections="all" openMultiple idPrefix="page-" />
      <FileViewerSettings
        defaultSections="all"
        openMultiple
        idPrefix="popover-"
      />
    </>,
  );
  const toggles = screen.getAllByRole("switch", {
    name: "Ask Hydrus to resize preview image to fit screen",
  });
  fireEvent.click(toggles[0]);
  expect(
    toggles.every((toggle) => toggle.getAttribute("aria-checked") === "false"),
  ).toBe(true);
  const ids = [...container.querySelectorAll("[id]")].map(
    (element) => element.id,
  );
  expect(new Set(ids).size).toBe(ids.length);
});
