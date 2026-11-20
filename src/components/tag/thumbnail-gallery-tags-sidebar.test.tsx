// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { startTransition } from "react";
import { TagStatus } from "@/integrations/hydrus-api/models";
import { RightSidebar } from "@/components/app-shell/right-sidebar";
import {
  RightSidebarPortal,
  RightSidebarProvider,
} from "@/components/app-shell/right-sidebar-portal";
import { useIsMobile } from "@/hooks/use-mobile";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import * as tagItems from "@/lib/tag-sidebar-items";
import { useSidebarSide } from "@/stores/sidebar-store";
import { ThumbnailGalleryTagsSidebar } from "./thumbnail-gallery-tags-sidebar";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";

// theme-store calls window.matchMedia at initialisation; stub the module to avoid jsdom errors.
vi.mock("@/stores/theme-store", () => ({
  useThemeStore: () => ({ activeTheme: "light" }),
  useActiveTheme: () => "light",
}));

// useIsMobile calls matchMedia at render time; jsdom doesn't support it.
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: vi.fn(() => false) }));

// ThumbnailGalleryTagsSidebar resolves the "all tags" service id via this query.
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useAllKnownTagsServiceQuery: vi.fn(() => ({ data: "all" })),
}));

const frames = new Map<number, FrameRequestCallback>();
let nextFrame = 0;

beforeEach(() => {
  frames.clear();
  nextFrame = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++nextFrame, callback);
    return nextFrame;
  });
  vi.stubGlobal("cancelAnimationFrame", (frame: number) =>
    frames.delete(frame),
  );
  vi.mocked(useIsMobile).mockReturnValue(false);
  const sidebar = renderHook(() => useSidebarSide("right"));
  act(() => {
    sidebar.result.current.setMobileOpen(false);
    sidebar.result.current.setDesktopOpen(true);
  });
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function paintFrame() {
  act(() => {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback(performance.now());
  });
}

const meta = {
  tags: {
    all: {
      display_tags: {
        [TagStatus.CURRENT]: ["zebra", "apple", "character:mid"],
      },
    },
  },
} as unknown as FileMetadata;

function renderWithClient(ui: ReactNode) {
  const qc = new QueryClient();
  return render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    ),
  });
}

test("custom title with thumbnail gallery sort options", () => {
  const aggregate = vi.spyOn(tagItems, "createTagItems");
  renderWithClient(
    <ThumbnailGalleryTagsSidebar
      items={[meta]}
      title="Current file"
      showIndex={false}
    />,
  );
  expect(aggregate).not.toHaveBeenCalled();
  paintFrame();
  expect(aggregate).not.toHaveBeenCalled();
  paintFrame();
  expect(aggregate).toHaveBeenCalledExactlyOnceWith([meta], "all");
  expect(screen.getByText("Current file")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Count" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Namespace" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Hydrus" })).toBeNull();
});

test("defaults: title 'Tags' and Count/Namespace options", () => {
  renderWithClient(<ThumbnailGalleryTagsSidebar items={[meta]} />);
  paintFrame();
  paintFrame();
  expect(screen.getByText("Tags")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Count" })).toBeTruthy();
});

test.each([false, true])(
  "skips a closed gallery's tag work and opens with the latest files (mobile=%s)",
  (isMobile) => {
    vi.mocked(useIsMobile).mockReturnValue(isMobile);
    const sidebar = renderHook(() => useSidebarSide("right"));
    if (!isMobile) act(() => sidebar.result.current.setDesktopOpen(false));
    const aggregate = vi.spyOn(tagItems, "createTagItems");
    const files = Array.from({ length: 10_000 }, () => meta);
    const { rerender } = renderWithClient(
      <ThumbnailGalleryTagsSidebar items={files} />,
    );
    const latest = [{ ...meta, file_id: 2 }];
    rerender(<ThumbnailGalleryTagsSidebar items={latest} />);
    paintFrame();
    paintFrame();
    expect(aggregate).not.toHaveBeenCalled();
    expect(useAllKnownTagsServiceQuery).not.toHaveBeenCalled();

    act(() => {
      if (isMobile) sidebar.result.current.setMobileOpen(true);
      else sidebar.result.current.setDesktopOpen(true);
    });
    expect(aggregate).not.toHaveBeenCalled();
    paintFrame();
    paintFrame();
    expect(aggregate).toHaveBeenCalledExactlyOnceWith(latest, "all");
  },
);

test("coalesces gallery snapshots across transitions without preparing intermediate files", () => {
  const aggregate = vi.spyOn(tagItems, "createTagItems");
  const { rerender } = renderWithClient(
    <ThumbnailGalleryTagsSidebar items={[meta]} />,
  );
  paintFrame();
  paintFrame();
  aggregate.mockClear();
  const intermediate = [{ ...meta, file_id: 2 }];
  const latest = [{ ...meta, file_id: 3 }];
  act(() => {
    startTransition(() =>
      rerender(<ThumbnailGalleryTagsSidebar items={intermediate} />),
    );
  });
  expect(screen.getByText("Tags").closest('[aria-busy="true"]')).not.toBeNull();
  paintFrame();
  rerender(<ThumbnailGalleryTagsSidebar items={latest} />);
  paintFrame();
  expect(aggregate).not.toHaveBeenCalled();
  paintFrame();
  expect(aggregate).toHaveBeenCalledExactlyOnceWith(latest, "all");
  expect(
    screen.getByText("Tags").closest('[aria-busy="false"]'),
  ).not.toBeNull();
});

test("retains the search filter when closed and reopened", () => {
  const sidebar = renderHook(() => useSidebarSide("right"));
  renderWithClient(<ThumbnailGalleryTagsSidebar items={[meta]} />);
  paintFrame();
  paintFrame();
  fireEvent.change(screen.getByPlaceholderText("Filter tags…"), {
    target: { value: "apple" },
  });
  act(() => sidebar.result.current.setDesktopOpen(false));
  expect(screen.queryByPlaceholderText("Filter tags…")).toBeNull();
  act(() => sidebar.result.current.setDesktopOpen(true));
  paintFrame();
  paintFrame();
  expect(
    screen.getByPlaceholderText<HTMLInputElement>("Filter tags…").value,
  ).toBe("apple");
});

test("keeps the portal registered when hidden tag content is unmounted", () => {
  const sidebar = renderHook(() => useSidebarSide("right"));
  act(() => sidebar.result.current.setDesktopOpen(false));
  const aggregate = vi.spyOn(tagItems, "createTagItems");
  const { container } = renderWithClient(
    <RightSidebarProvider>
      <RightSidebarPortal>
        <ThumbnailGalleryTagsSidebar items={[meta]} />
      </RightSidebarPortal>
      <RightSidebar />
    </RightSidebarProvider>,
  );
  expect(
    container.querySelector('[data-slot="right-sidebar-slot"]'),
  ).not.toBeNull();
  expect(aggregate).not.toHaveBeenCalled();
  act(() => sidebar.result.current.setDesktopOpen(true));
  paintFrame();
  paintFrame();
  expect(screen.getByRole("button", { name: "Count" })).toBeTruthy();
  expect(aggregate).toHaveBeenCalledExactlyOnceWith([meta], "all");
});
