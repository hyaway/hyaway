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
import { IconArchive } from "@tabler/icons-react";
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";
import { afterEach, expect, test, vi } from "vitest";
import { ReviewQuickActions } from "./review-quick-actions";
import type { ReactNode } from "react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import { useQuickActions } from "@/stores/quick-actions-store";

const execute = vi.fn();
vi.mock("@/stores/theme-store", () => ({ useActiveTheme: () => "light" }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/cross-tab-sync", () => ({ setupCrossTabSync: vi.fn() }));
vi.mock("@/components/file-actions/file-action-executor", () => ({
  FileActionsProvider: ({ children }: { children: ReactNode }) => children,
  useFileItemActions: () => ({
    getCommand: () => ({
      id: "archive",
      label: "Archive",
      icon: IconArchive,
      onClick: execute,
    }),
  }),
}));
vi.mock("@/components/file-actions/file-ratings-menu-content", () => ({
  FileRatingsMenuContent: () => null,
}));

const data = {
  file_id: 42,
  mime: "image/png",
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  width: 200,
  height: 200,
  size: 1,
  duration: null,
  has_audio: false,
  hash: "fixture",
  num_frames: 1,
  num_words: null,
} satisfies FileMetadata;

afterEach(() => {
  cleanup();
  const { result, unmount } = renderHook(useQuickActions);
  act(() => result.current.reset());
  unmount();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test("hides unsupported-only configurations and reacts to newly configured file actions", async () => {
  const { result } = renderHook(useQuickActions);
  act(() => {
    result.current.reset();
    result.current.addButton({ type: "hideFromView" });
  });
  render(<ReviewQuickActions data={data} />);
  expect(screen.queryByRole("button", { name: "Quick actions" })).toBeNull();

  act(() => result.current.addButton({ type: "archive" }));
  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const archive = await screen.findByRole("menuitem", { name: "Archive" });
  expect(screen.getAllByRole("menuitem")).toHaveLength(1);
  fireEvent.click(archive);
  expect(execute).toHaveBeenCalledOnce();
});

test("opens the current file's details when Open is the only quick action", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const { result } = renderHook(useQuickActions);
  act(() => {
    result.current.reset();
    result.current.addButton({ type: "open" });
  });
  const rootRoute = createRootRoute();
  const reviewRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/review",
    component: () => <ReviewQuickActions data={data} />,
  });
  const detailsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/file/$fileId",
    component: () => <h1>File details</h1>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([reviewRoute, detailsRoute]),
    history: createMemoryHistory({ initialEntries: ["/review"] }),
  });
  await act(() => router.load());
  render(<RouterProvider router={router} />);

  fireEvent.click(screen.getByRole("button", { name: "Quick actions" }));
  const open = await screen.findByRole("menuitem", { name: "Open details" });
  expect(open.getAttribute("href")).toBe("/file/42");
  expect(open.getAttribute("target")).toBeNull();
  fireEvent.click(open);
  expect(
    await screen.findByRole("heading", { name: "File details" }),
  ).toBeTruthy();
  expect(router.state.location.pathname).toBe("/file/42");
  expect(execute).not.toHaveBeenCalled();
});
