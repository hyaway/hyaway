// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TagStatus } from "@/integrations/hydrus-api/models";
import { useGalleryFilterActions } from "@/stores/gallery-filter-store";
import { useGalleryContextFileIds } from "./use-gallery-context-file-ids";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { ReactNode } from "react";

const { useInfiniteGetFilesMetadata } = vi.hoisted(() => ({
  useInfiniteGetFilesMetadata: vi.fn(),
}));

vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useInfiniteGetFilesMetadata,
}));

vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useAllKnownTagsServiceQuery: () => ({ data: "all" }),
}));

function makeMetadata(
  fileId: number,
  state: Partial<Pick<FileMetadata, "is_inbox" | "is_trashed" | "is_deleted">>,
  tags: Array<string> = [],
): FileMetadata {
  return {
    file_id: fileId,
    is_inbox: true,
    is_trashed: false,
    is_deleted: false,
    tags: {
      all: {
        display_tags: {
          [TagStatus.CURRENT]: tags,
          [TagStatus.PENDING]: [],
        },
        storage_tags: {},
      },
    },
    ...state,
  } as unknown as FileMetadata;
}

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

describe("useGalleryContextFileIds", () => {
  beforeEach(() => {
    useInfiniteGetFilesMetadata.mockReset();
    useInfiniteGetFilesMetadata.mockReturnValue({ data: undefined });
    const { result } = renderHook(() => useGalleryFilterActions());
    act(() => result.current.resetAll());
  });

  it("filters out already-archived files on mount but keeps newly archived files in place while mounted", () => {
    const sourceFileIds = [1, 2, 3, 4];
    const reviewSource = { type: "remotePage", pageKey: "p1" } as const;

    const { result: filterActions } = renderHook(() =>
      useGalleryFilterActions(),
    );
    act(() => {
      filterActions.current.toggleStatusVisible("remotePage:p1", "archived");
    });

    // Initially: 2 is already archived, 1/3/4 are inbox
    useInfiniteGetFilesMetadata.mockReturnValue({
      data: {
        pages: [
          {
            metadata: [
              makeMetadata(1, { is_inbox: true }),
              makeMetadata(2, { is_inbox: false }),
              makeMetadata(3, { is_inbox: true }),
              makeMetadata(4, { is_inbox: true }),
            ],
          },
        ],
      },
    });

    const { result, rerender } = renderHook(
      () =>
        useGalleryContextFileIds({
          sourceFileIds,
          reviewSource,
        }),
      { wrapper: createWrapper() },
    );

    expect(result.current).toEqual([1, 3, 4]);

    // User archives file 3 while viewing it — stays in place while mounted
    useInfiniteGetFilesMetadata.mockReturnValue({
      data: {
        pages: [
          {
            metadata: [
              makeMetadata(1, { is_inbox: true }),
              makeMetadata(2, { is_inbox: false }),
              makeMetadata(3, { is_inbox: false }),
              makeMetadata(4, { is_inbox: true }),
            ],
          },
        ],
      },
    });

    rerender();
    expect(result.current).toEqual([1, 3, 4]);

    // Fresh mount (re-entering from gallery) excludes file 3
    const fresh = renderHook(
      () =>
        useGalleryContextFileIds({
          sourceFileIds,
          reviewSource,
        }),
      { wrapper: createWrapper() },
    );
    expect(fresh.result.current).toEqual([1, 4]);
  });

  it("preserves namespace-sorted position for newly filtered files while mounted", () => {
    const sourceFileIds = [1, 2, 3];
    const reviewSource = { type: "searchPage", entryKey: "s1" } as const;
    const namespaceSort = {
      mode: "namespaces" as const,
      namespaces: ["series"],
      sortAsc: true,
    };

    const { result: filterActions } = renderHook(() =>
      useGalleryFilterActions(),
    );
    act(() => {
      filterActions.current.toggleStatusVisible("searchPage:s1", "archived");
    });

    useInfiniteGetFilesMetadata.mockReturnValue({
      data: {
        pages: [
          {
            metadata: [
              makeMetadata(1, { is_inbox: true }, ["series:c"]),
              makeMetadata(2, { is_inbox: true }, ["series:a"]),
              makeMetadata(3, { is_inbox: true }, ["series:b"]),
            ],
          },
        ],
      },
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
    });

    const { result, rerender } = renderHook(
      () =>
        useGalleryContextFileIds({
          sourceFileIds,
          reviewSource,
          namespaceSort,
          currentFileId: 3,
        }),
      { wrapper: createWrapper() },
    );

    expect(result.current).toEqual([2, 3, 1]);

    // Archiving file 3 while mounted keeps it in its sorted middle slot
    useInfiniteGetFilesMetadata.mockReturnValue({
      data: {
        pages: [
          {
            metadata: [
              makeMetadata(1, { is_inbox: true }, ["series:c"]),
              makeMetadata(2, { is_inbox: true }, ["series:a"]),
              makeMetadata(3, { is_inbox: false }, ["series:b"]),
            ],
          },
        ],
      },
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
    });

    rerender();
    expect(result.current).toEqual([2, 3, 1]);
  });
});
