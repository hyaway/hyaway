// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TagStatus } from "@/integrations/hydrus-api/models";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSidebarSide } from "@/stores/sidebar-store";

import { FileTagsSidebar } from "./file-tags-sidebar";
import type { ReactNode } from "react";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { TagItem } from "@/lib/tag-sidebar-types";

// theme-store calls window.matchMedia at initialisation; stub the module to avoid jsdom errors.
vi.mock("@/stores/theme-store", () => ({
  useThemeStore: () => ({ activeTheme: "light" }),
  useActiveTheme: () => "light",
}));

// useIsMobile calls matchMedia at render time; jsdom doesn't support it.
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: vi.fn(() => false) }));

vi.mock("@/components/app-shell/right-sidebar-portal", () => ({
  RightSidebarPortal: ({ children }: { children: ReactNode }) => (
    <>{children}</>
  ),
}));

vi.mock("@/components/tag/tags-sidebar", () => ({
  TagsSidebar: ({ title, tags }: { title: string; tags: Array<TagItem> }) => {
    waitForTags(tags);
    return (
      <div aria-label={title}>
        {tags.map(({ tag }) => (
          <button key={tag}>{tag}</button>
        ))}
      </div>
    );
  },
}));

vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useAllKnownTagsServiceQuery: () => ({ data: "all" }),
}));

const { useGetSingleFileMetadata, waitForTags } = vi.hoisted(() => ({
  useGetSingleFileMetadata:
    vi.fn<() => { data: Pick<FileMetadata, "file_id" | "tags"> | undefined }>(),
  waitForTags: vi.fn<(tags: Array<TagItem>) => void>(),
}));

vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useGetSingleFileMetadata,
}));

beforeEach(() => {
  vi.mocked(useIsMobile).mockReturnValue(false);
  const sidebar = renderHook(() => useSidebarSide("right"));
  act(() => {
    sidebar.result.current.setMobileOpen(false);
    sidebar.result.current.setDesktopOpen(true);
  });
  useGetSingleFileMetadata.mockClear();
  useGetSingleFileMetadata.mockReturnValue({ data: undefined });
  waitForTags.mockReset();
});
afterEach(cleanup);

test("loads metadata for the provided file id", async () => {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <FileTagsSidebar fileId={123} />
    </QueryClientProvider>,
  );
  await screen.findByLabelText("File tags");
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(123);
});

test.each([false, true])(
  "does not mount hidden tag work and loads the current file when opened (mobile=%s)",
  async (isMobile) => {
    vi.mocked(useIsMobile).mockReturnValue(isMobile);
    const sidebar = renderHook(() => useSidebarSide("right"));
    if (!isMobile) act(() => sidebar.result.current.setDesktopOpen(false));
    const { rerender } = render(<FileTagsSidebar fileId={123} />);
    expect(useGetSingleFileMetadata).not.toHaveBeenCalled();
    expect(waitForTags).not.toHaveBeenCalled();

    rerender(<FileTagsSidebar fileId={456} />);
    expect(useGetSingleFileMetadata).not.toHaveBeenCalled();

    act(() => {
      if (isMobile) sidebar.result.current.setMobileOpen(true);
      else sidebar.result.current.setDesktopOpen(true);
    });
    await screen.findByLabelText("File tags");
    expect(useGetSingleFileMetadata).toHaveBeenCalledWith(456);
    expect(useGetSingleFileMetadata).not.toHaveBeenCalledWith(123);
    expect(screen.getByLabelText("File tags")).toBeTruthy();
  },
);

test("loads an explicitly opened mobile drawer on desktop", async () => {
  const sidebar = renderHook(() => useSidebarSide("right"));
  act(() => sidebar.result.current.setMobileOpen(true));
  render(<FileTagsSidebar fileId={123} />);
  await screen.findByLabelText("File tags");
  expect(useGetSingleFileMetadata).toHaveBeenCalledWith(123);
});

test("makes previous-file tags inert while the next file's tags are pending", async () => {
  const file = (fileId: number, tag: string) => ({
    file_id: fileId,
    tags: {
      all: {
        display_tags: { [TagStatus.CURRENT]: [tag] },
        storage_tags: {},
      },
    },
  });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let ready = false;
  waitForTags.mockImplementation((tags) => {
    if (!ready && tags.some(({ tag }) => tag === "new")) throw pending;
  });
  useGetSingleFileMetadata.mockReturnValue({ data: file(123, "old") });
  const { rerender } = render(
    <Suspense fallback="Preparing tags">
      <FileTagsSidebar fileId={123} />
    </Suspense>,
  );
  await screen.findByText("old");
  useGetSingleFileMetadata.mockReturnValue({ data: file(456, "new") });

  rerender(
    <Suspense fallback="Preparing tags">
      <FileTagsSidebar fileId={456} />
    </Suspense>,
  );

  const staleContent = screen.getByText("old").closest("[inert]");
  expect(staleContent?.getAttribute("aria-busy")).toBe("true");
  expect(staleContent?.hasAttribute("inert")).toBe(true);
  expect(screen.queryByText("Preparing tags")).toBeNull();

  await act(async () => {
    ready = true;
    release();
    await pending;
  });

  const currentContent = (await screen.findByText("new")).closest(
    "[aria-busy]",
  );
  expect(currentContent?.getAttribute("aria-busy")).toBe("false");
  expect(currentContent?.hasAttribute("inert")).toBe(false);
  expect(screen.queryByText("old")).toBeNull();
});
