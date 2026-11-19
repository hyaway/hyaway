// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewQueueSettings } from "./review-queue-settings";

vi.mock("@/stores/review-queue-store", () => ({
  useReviewQueueCount: () => 0,
  useReviewQueueActions: () => ({ clearQueue: vi.fn() }),
}));

afterEach(cleanup);

test("keeps queue data controls without separate image-loading preferences", () => {
  render(<ReviewQueueSettings />);
  expect(screen.getByText("Track watch history")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Clear" })).toBeTruthy();
  expect(screen.queryByText("Preview quality")).toBeNull();
  expect(screen.queryByText("Optimize images over")).toBeNull();
});

test("can omit the clear action while preparing an empty review", () => {
  render(<ReviewQueueSettings hideClearQueue />);
  expect(screen.getByText("Track watch history")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
});
