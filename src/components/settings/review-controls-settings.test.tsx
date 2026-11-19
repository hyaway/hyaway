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
import { afterEach, expect, test, vi } from "vitest";
import { useReviewSettingsActions } from "@/stores/review-settings-store";
import { ReviewControlsSettings } from "./review-controls-settings";

const queue = vi.hoisted(() => ({ count: 0, clear: vi.fn() }));

vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueCount: () => queue.count,
  useReviewQueueIsEmpty: () => queue.count === 0,
  useReviewQueueActions: () => ({ clearQueue: queue.clear }),
}));

vi.mock("./swipe-bindings/swipe-bindings-config", () => ({
  SwipeBindingsConfig: ({ disabled }: { disabled: boolean }) => (
    <div data-testid="swipe-bindings" data-disabled={String(disabled)} />
  ),
}));

afterEach(() => {
  cleanup();
  queue.count = 0;
  queue.clear.mockClear();
});

test("keeps input controls visible and thresholds responsive to gestures", () => {
  const { result } = renderHook(useReviewSettingsActions);
  act(() => result.current.resetControlsSettings());
  render(<ReviewControlsSettings idPrefix="test-" />);

  expect(screen.queryByText("Review display mode")).toBeNull();
  expect(screen.getByText("Keyboard shortcuts").getAttribute("for")).toBe(
    "test-shortcuts-enabled",
  );
  expect(screen.getByText("Swipe gestures").getAttribute("for")).toBe(
    "test-gestures-enabled",
  );
  const gestures = screen.getByRole("switch", { name: "Swipe gestures" });

  fireEvent.click(screen.getByRole("button", { name: "Swipe thresholds" }));
  const showThresholds = screen.getByRole("switch", {
    name: "Show gesture thresholds",
  });
  expect(showThresholds.hasAttribute("data-disabled")).toBe(false);
  fireEvent.click(gestures);
  expect(showThresholds.hasAttribute("data-disabled")).toBe(true);
  act(() => result.current.resetControlsSettings());
});

test("keeps swipe actions locked until the queue is cleared", () => {
  queue.count = 2;
  render(<ReviewControlsSettings defaultSections={["swipe-actions"]} />);

  expect(
    screen.getByTestId("swipe-bindings").getAttribute("data-disabled"),
  ).toBe("true");
  expect(screen.getByText("2 files in review")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(queue.clear).toHaveBeenCalledOnce();
});

test("can hide the swipe editor when the page already shows it", () => {
  render(<ReviewControlsSettings hideSwipeActions />);
  expect(screen.queryByRole("button", { name: "Swipe actions" })).toBeNull();
  expect(screen.getByRole("button", { name: "Swipe thresholds" })).toBeTruthy();
  expect(screen.getByRole("switch", { name: "Swipe gestures" })).toBeTruthy();
});

test("shows supplied swipe summary instead of the disabled editor", () => {
  queue.count = 2;
  render(
    <ReviewControlsSettings
      defaultSections={["swipe-actions"]}
      swipeActionsContent={<p>Selected actions</p>}
    />,
  );
  expect(screen.getByText("Selected actions")).toBeTruthy();
  expect(screen.queryByTestId("swipe-bindings")).toBeNull();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});
