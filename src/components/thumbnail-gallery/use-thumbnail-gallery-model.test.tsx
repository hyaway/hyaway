// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TagStatus } from "@/integrations/hydrus-api/models";
import { getInfiniteFileMetadataQueryKey } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useGalleryFilterActions } from "@/stores/gallery-filter-store";
import {
  ThumbnailGalleryRoot,
  useThumbnailGalleryContext,
  useThumbnailGalleryItemContext,
} from "./thumbnail-gallery-context";
import { useThumbnailGalleryModel } from "./use-thumbnail-gallery-model";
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

vi.mock("@/stores/metadata-settings-store", () => ({
  useLoadAllMetadataByDefault: () => false,
}));

function metadata(fileId: number, tags: Array<string> = []): FileMetadata {
  return {
    file_id: fileId,
    tags: {
      all: {
        display_tags: {
          [TagStatus.CURRENT]: tags,
          [TagStatus.PENDING]: [],
        },
        storage_tags: {},
      },
    },
  } as unknown as FileMetadata;
}

function createMetadataQuery(items: Array<FileMetadata>, hasNextPage = true) {
  return {
    data: {
      pages: [{ metadata: items }],
      pageParams: [0],
    },
    hasNextPage,
    isFetchingNextPage: false,
    isPending: false,
    isError: false,
  };
}

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

beforeEach(() => {
  useInfiniteGetFilesMetadata.mockReset();
  useInfiniteGetFilesMetadata.mockReturnValue(
    createMetadataQuery([metadata(1), metadata(2), metadata(3)]),
  );
  const { result } = renderHook(() => useGalleryFilterActions());
  act(() => result.current.resetAll());
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("useThumbnailGalleryModel", () => {
  it("exposes source, hidden, visible, and review ordering", () => {
    const fileIds = [1, 2, 3];
    const reviewSource = {
      type: "predefinedSearch",
      key: "recentlyInboxed",
    } as const;
    const { result } = renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds,
          hiddenFileViewData: { hyaway: { hiddenFileIds: [2] } },
          reviewSource,
        }),
      { wrapper: createWrapper() },
    );

    expect(result.current.state.sourceFileIds).toBe(fileIds);
    expect(result.current.state.hiddenFileIds).toEqual([2]);
    expect(result.current.state.visibleFileIds).toEqual([1, 3]);
    expect(result.current.state.hiddenLabel).toBe("1 hidden file");
    expect(result.current.state.view.reviewFileIds).toEqual([1, 3]);
    expect(result.current.meta.reviewSource).toBe(reviewSource);
  });

  it("exposes current load-all action state and enables loading on command", () => {
    const fileIds = [1, 2, 3];
    const { result } = renderHook(() => useThumbnailGalleryModel({ fileIds }), {
      wrapper: createWrapper(),
    });

    expect(result.current.actions.loadAllMetadata.label).toBe(
      "Load all metadata (3)",
    );
    expect(result.current.actions.loadAllMetadata.disabled).toBe(false);
    expect(result.current.meta.shouldLoadAllMetadata).toBe(false);

    act(() => {
      result.current.actions.loadAllMetadata.onClick();
    });

    expect(useInfiniteGetFilesMetadata).toHaveBeenLastCalledWith(
      fileIds,
      false,
      { loadAll: true },
    );
    expect(result.current.meta.shouldLoadAllMetadata).toBe(true);
  });

  it("only exposes show-hidden when hidden files have a source", () => {
    const hiddenFileViewData = { hyaway: { hiddenFileIds: [2] } };
    const withoutSource = renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds: [1, 2, 3],
          hiddenFileViewData,
        }),
      { wrapper: createWrapper() },
    );
    const withSource = renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds: [1, 2, 3],
          hiddenFileViewData,
          reviewSource: {
            type: "predefinedSearch",
            key: "recentlyInboxed",
          },
        }),
      { wrapper: createWrapper() },
    );

    expect(withoutSource.result.current.actions.showHiddenFiles).toBeNull();
    expect(withSource.result.current.actions.showHiddenFiles?.label).toBe(
      "Show 1 hidden files",
    );
  });

  it("projects loaded items through namespace sorting", () => {
    useInfiniteGetFilesMetadata.mockReturnValue(
      createMetadataQuery([
        metadata(1, ["series:b"]),
        metadata(2, ["series:a"]),
      ]),
    );

    const { result } = renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds: [1, 2],
          namespaceSort: {
            mode: "namespaces",
            namespaces: ["series"],
            sortAsc: true,
          },
        }),
      { wrapper: createWrapper() },
    );

    expect(
      result.current.state.view.visibleLoadedItems.map((item) => item.file_id),
    ).toEqual([2, 1]);
    expect(result.current.state.view.reviewFileIds).toEqual([2, 1]);
  });

  it("passes request-all metadata through to the loader", () => {
    const fileIds = [1, 2, 3];

    renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds,
          requestAllMetadata: true,
        }),
      { wrapper: createWrapper() },
    );

    expect(useInfiniteGetFilesMetadata).toHaveBeenLastCalledWith(
      fileIds,
      false,
      { loadAll: true },
    );
  });

  it("applies per-view status filters alongside manual hidden files", () => {
    useInfiniteGetFilesMetadata.mockReturnValue(
      createMetadataQuery([
        {
          ...metadata(1),
          is_inbox: true,
          is_trashed: false,
          is_deleted: false,
        },
        {
          ...metadata(2),
          is_inbox: false,
          is_trashed: false,
          is_deleted: false,
        },
        {
          ...metadata(3),
          is_inbox: false,
          is_trashed: true,
          is_deleted: true,
        },
      ]),
    );

    const reviewSource = {
      type: "remotePage",
      pageKey: "page-1",
    } as const;
    const { result: filterActions } = renderHook(() =>
      useGalleryFilterActions(),
    );
    act(() => {
      filterActions.current.toggleStatusVisible(
        "remotePage:page-1",
        "archived",
      );
    });

    const { result } = renderHook(
      () =>
        useThumbnailGalleryModel({
          fileIds: [1, 2, 3, 4],
          hiddenFileViewData: { hyaway: { hiddenFileIds: [1] } },
          reviewSource,
        }),
      { wrapper: createWrapper() },
    );

    // 1 is manually hidden, 2 is archived-filtered, 3 is trashed (not hidden by archived), 4 is unloaded
    expect(result.current.state.visibleFileIds).toEqual([3, 4]);
    expect(result.current.state.view.reviewFileIds).toEqual([3, 4]);
    expect(result.current.state.hiddenFileIds).toEqual([1, 2]);
    expect(result.current.state.statusFilteredCount).toBe(1);
    expect(result.current.state.hiddenLabel).toBe("1 hidden file, 1 filtered");
  });
});

describe("ThumbnailGalleryRoot", () => {
  it("binds item commands to the model's live metadata query, not projected render data", () => {
    const client = new QueryClient();
    const fileIds = [1, 2, 3];
    const key = getInfiniteFileMetadataQueryKey(fileIds);
    function Gallery({ children }: { children: ReactNode }) {
      const model = useThumbnailGalleryModel({ fileIds });
      return (
        <ThumbnailGalleryRoot model={model}>{children}</ThumbnailGalleryRoot>
      );
    }
    const { result, unmount } = renderHook(useThumbnailGalleryItemContext, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
          <Gallery>{children}</Gallery>
        </QueryClientProvider>
      ),
    });
    const { readMetadata } = result.current;
    expect(readMetadata(client, 1)).toBeUndefined();
    client.setQueryData(key, {
      pages: [{ metadata: [{ file_id: 1, is_inbox: true }] }],
      pageParams: [0],
    });
    expect(readMetadata(client, 1)?.is_inbox).toBe(true);
    client.setQueryData(key, {
      pages: [{ metadata: [{ file_id: 1, is_inbox: false }] }],
      pageParams: [0],
    });
    expect(readMetadata(client, 1)?.is_inbox).toBe(false);
    expect(client.getQueryState(["getSingleFileMetadata", 1])).toBeUndefined();
    unmount();
    client.clear();
  });

  it("derives review IDs and source from the model", () => {
    function ContextProbe() {
      const { state, meta } = useThumbnailGalleryContext();
      return (
        <div data-testid="context">
          {JSON.stringify({
            reviewFileIds: state.view.reviewFileIds,
            reviewSource: meta.reviewSource,
          })}
        </div>
      );
    }

    function TestGallery() {
      const model = useThumbnailGalleryModel({
        fileIds: [1, 2, 3],
        hiddenFileViewData: { hyaway: { hiddenFileIds: [2] } },
        reviewSource: {
          type: "predefinedSearch",
          key: "recentlyInboxed",
        },
      });

      return (
        <ThumbnailGalleryRoot model={model}>
          <ContextProbe />
        </ThumbnailGalleryRoot>
      );
    }

    render(<TestGallery />, { wrapper: createWrapper() });

    expect(JSON.parse(screen.getByTestId("context").textContent)).toEqual({
      reviewFileIds: [1, 3],
      reviewSource: {
        type: "predefinedSearch",
        key: "recentlyInboxed",
      },
    });
  });

  it("throws outside a gallery root", () => {
    function ContextProbe() {
      useThumbnailGalleryContext();
      return null;
    }

    expect(() => render(<ContextProbe />)).toThrow(
      "useThumbnailGalleryContext must be used within ThumbnailGalleryRoot",
    );
  });
});
