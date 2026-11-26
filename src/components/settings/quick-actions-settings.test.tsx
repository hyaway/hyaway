// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useQuickActions } from "@/stores/quick-actions-store";
import { QuickActionsSettings } from "./quick-actions-settings";
import type { QuickActionsDndList } from "./quick-actions-dnd";

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("./file-action-picker", () => ({
  FileActionPicker: ({ label }: { label: string }) => <div>{label}</div>,
}));
vi.mock("./file-action-configuration-editor", () => ({
  FileRatingActionEditor: () => null,
  FileSimilarSearchActionEditor: () => null,
  FileTagActionEditor: () => null,
  FileTagSearchActionEditor: () => null,
}));

const dndGate = vi.hoisted(() => {
  let resolve!: () => void;
  const ready = new Promise<void>((done) => {
    resolve = done;
  });
  return { ready, resolve };
});

vi.mock("./quick-actions-dnd", async () => {
  await dndGate.ready;
  const MockDndList: typeof QuickActionsDndList = ({ buttons, renderItem }) => (
    <ol aria-label="Quick actions">
      {buttons.map((button, index) =>
        renderItem({ button, index, dndDisabled: false }),
      )}
    </ol>
  );
  return { QuickActionsDndList: MockDndList };
});

beforeEach(() => {
  const { result } = renderHook(useQuickActions);
  act(() => {
    result.current.reset();
    result.current.addButton({ type: "archive" });
  });
});

afterEach(cleanup);

test("renders quick actions immediately with disabled drag handle until dnd loads", async () => {
  render(<QuickActionsSettings />);
  const handle = screen.getByRole("button", {
    name: "Reorder quick action 1: Archive / Unarchive",
  });
  expect(handle).toHaveProperty("disabled", true);

  await act(async () => {
    dndGate.resolve();
    await dndGate.ready;
  });

  await waitFor(() =>
    expect(
      screen.getByRole("button", {
        name: "Reorder quick action 1: Archive / Unarchive",
      }),
    ).toHaveProperty("disabled", false),
  );
});
