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
  waitFor,
  within,
} from "@testing-library/react";
import { IconArchive } from "@tabler/icons-react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  FileDetailActionsProvider,
  FileDetailQuickActions,
} from "./file-detail-quick-actions";
import type { FileCommand } from "@/components/file-actions/file-action-executor";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";
import { useQuickActions } from "@/stores/quick-actions-store";

const mocks = vi.hoisted(() => ({
  execute: vi.fn(),
  resolve: vi.fn<() => FileCommand>(),
}));

vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  FileActionsProvider: ({ children }: { children: ReactNode }) => children,
  useFileItemActions: () => ({ getCommand: mocks.resolve }),
}));
vi.mock("@/components/file-actions/file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => (
    <div role="menuitem">Pick favourites rating</div>
  ),
}));

const data = {
  file_id: 42,
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  has_audio: null,
  hash: "fixture",
  height: 200,
  width: 200,
  mime: "image/png",
  num_frames: null,
  num_words: null,
  size: 1,
} satisfies FileMetadata;

let actions: ReturnType<typeof useQuickActions>;

beforeEach(() => {
  vi.clearAllMocks();
  actions = renderHook(useQuickActions).result.current;
  act(() => actions.reset());
  mocks.resolve.mockReturnValue({
    id: "archive",
    label: "Archive",
    icon: IconArchive,
    onClick: mocks.execute,
  });
});

afterEach(() => {
  cleanup();
  act(() => actions.reset());
  vi.restoreAllMocks();
});

test("omits page-irrelevant actions and hides the empty toolbar menu", () => {
  act(() => {
    actions.addButton({ type: "open" });
    actions.addButton({ type: "hideFromView" });
  });
  render(
    <FileDetailActionsProvider>
      <FileDetailQuickActions data={data} />
    </FileDetailActionsProvider>,
  );
  expect(screen.queryByRole("button", { name: "Quick actions" })).toBeNull();
  expect(screen.queryByText("Quick actions")).toBeNull();
  expect(mocks.resolve).not.toHaveBeenCalled();
});

test("opens configured actions from the image toolbar and executes once", async () => {
  act(() => {
    actions.addButton({ type: "open" });
    actions.addButton({ type: "archive" });
    actions.addButton({ type: "ratingMenu", serviceKey: "favourites" });
    actions.addButton({ type: "hideFromView" });
  });
  const imageClick = vi.fn();
  render(
    <div onClick={imageClick}>
      <FileDetailActionsProvider>
        <FileDetailQuickActions data={data} />
      </FileDetailActionsProvider>
    </div>,
  );
  expect(mocks.resolve).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const archive = await screen.findByRole("menuitem", { name: "Archive" });
  expect(
    screen.getByRole("menuitem", { name: "Pick favourites rating" }),
  ).toBeTruthy();
  expect(screen.queryByRole("menuitem", { name: "Open details" })).toBeNull();
  expect(screen.queryByRole("menuitem", { name: "Hide from view" })).toBeNull();
  fireEvent.click(archive);
  expect(mocks.execute).toHaveBeenCalledOnce();
  expect(imageClick).not.toHaveBeenCalled();
});

test("preserves disabled actions and their explanations", async () => {
  act(() => actions.addButton({ type: "archive" }));
  mocks.resolve.mockReturnValue({
    id: "archive",
    label: "Archive",
    icon: IconArchive,
    onClick: mocks.execute,
    disabled: true,
    disabledReason: "No permission to archive or trash files.",
  });
  render(
    <FileDetailActionsProvider>
      <FileDetailQuickActions data={data} />
    </FileDetailActionsProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const archive = await screen.findByRole("menuitem", { name: "Archive" });
  expect(archive.getAttribute("aria-disabled")).toBe("true");
  expect(archive.getAttribute("title")).toBe(
    "No permission to archive or trash files.",
  );
  fireEvent.click(archive);
  expect(mocks.execute).not.toHaveBeenCalled();
});

test("positions the quick-action menu using the toolbar button bounds", async () => {
  act(() => actions.addButton({ type: "archive" }));
  render(
    <FileDetailActionsProvider>
      <FileDetailQuickActions data={data} />
    </FileDetailActionsProvider>,
  );
  const trigger = screen.getByRole("button", { name: "Quick actions" });
  const bounds = vi
    .spyOn(trigger, "getBoundingClientRect")
    .mockReturnValue(new DOMRect(790, 506, 38, 36));
  fireEvent.click(trigger);
  await screen.findByRole("menuitem", { name: "Archive" });
  await waitFor(() => expect(bounds).toHaveBeenCalled());
});

test("portals the quick-action menu into the native fullscreen element", async () => {
  act(() => actions.addButton({ type: "archive" }));
  const fullscreen = document.createElement("div");
  document.body.append(fullscreen);
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => fullscreen,
  });
  try {
    render(
      <FileDetailActionsProvider>
        <FileDetailQuickActions data={data} />
      </FileDetailActionsProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
    await waitFor(() =>
      expect(
        within(fullscreen).getByRole("menuitem", { name: "Archive" }),
      ).toBeTruthy(),
    );
  } finally {
    cleanup();
    fullscreen.remove();
    Reflect.deleteProperty(document, "fullscreenElement");
  }
});
