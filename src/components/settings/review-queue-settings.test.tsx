// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewQueueSettings } from "./review-queue-settings";
import { useReviewSettingsActions } from "@/stores/review-settings-store";

vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueCount: () => 0,
  useReviewQueueActions: () => ({ clearQueue: vi.fn() }),
}));

afterEach(() => cleanup());

test("always exposes automatic-loading quality and threshold without source-mode choices", () => {
  render(<ReviewQueueSettings />);
  expect(screen.getByText("Preview quality")).toBeTruthy();
  expect(screen.getByText("Optimize images over")).toBeTruthy();
  expect(screen.getByText(/decoded bitmaps over 32 MiB/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Original" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Optimized" })).toBeNull();
  expect(screen.getByText(/Large images load progressively/)).toBeTruthy();
});

test("preserves the existing quality and threshold actions for automatic loading", () => {
  const actions = renderHook(useReviewSettingsActions).result.current;
  try {
    act(() => {
      actions.setRenderQuality(72);
      actions.setOptimizeSizeThresholdMB(7);
    });
    render(<ReviewQueueSettings />);
    expect(screen.getByText("Preview quality")).toBeTruthy();
    expect(screen.getByText("Optimize images over")).toBeTruthy();
    expect(screen.getByText("72")).toBeTruthy();
    expect(screen.getByText("7 MB")).toBeTruthy();
  } finally {
    act(() => actions.resetDataSettings());
  }
});

test("labels maximum Review preview quality as lossless", () => {
  const actions = renderHook(useReviewSettingsActions).result.current;
  try {
    act(() => actions.setRenderQuality(100));
    render(<ReviewQueueSettings />);
    expect(screen.getByText("Lossless")).toBeTruthy();
  } finally {
    act(() => actions.resetDataSettings());
  }
});
