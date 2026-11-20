// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { TagStatus } from "@/integrations/hydrus-api/models";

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
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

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
  useGetSingleFileMetadata.mockReturnValue({ data: undefined });
  waitForTags.mockReset();
});
afterEach(cleanup);

test("loads metadata for the provided file id", () => {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <FileTagsSidebar fileId={123} />
    </QueryClientProvider>,
  );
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
  useGetSingleFileMetadata.mockReturnValue({ data: file(456, "new") });

  rerender(
    <Suspense fallback="Preparing tags">
      <FileTagsSidebar fileId={456} />
    </Suspense>,
  );

  const staleContent = screen.getByText("old").closest("[aria-busy]");
  expect(staleContent?.getAttribute("aria-busy")).toBe("true");
  expect(staleContent?.hasAttribute("inert")).toBe(true);
  expect(screen.queryByText("Preparing tags")).toBeNull();

  await act(async () => {
    ready = true;
    release();
    await pending;
  });

  const currentContent = screen.getByText("new").closest("[aria-busy]");
  expect(currentContent?.getAttribute("aria-busy")).toBe("false");
  expect(currentContent?.hasAttribute("inert")).toBe(false);
  expect(screen.queryByText("old")).toBeNull();
});
