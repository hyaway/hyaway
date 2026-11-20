// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { fileIdsFingerprint } from "@/lib/file-ids-fingerprint";
import {
  getCachedGalleryFileMetadata,
  getCachedInfiniteFileMetadata,
  getCachedSingleFileMetadata,
  getInfiniteFileMetadataQueryKey,
  seedSingleFileMetadata,
  updateFileMetadataCaches,
} from "./file-metadata-cache";
import type { FileMetadata } from "../models";

function createQueryClient(staleTime = Infinity) {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime, retry: false },
    },
  });
}

function metadata(fileId: number, isInbox = true): FileMetadata {
  return {
    file_id: fileId,
    is_inbox: isInbox,
  } as FileMetadata;
}

it("expires an unopened direct metadata seed after the viewer's inactive retention", () => {
  vi.useFakeTimers();
  const client = createQueryClient();
  try {
    const file = metadata(42);
    seedSingleFileMetadata(client, file);
    expect(getCachedSingleFileMetadata(client, 42)).toBe(file);
    vi.advanceTimersByTime(10_001);
    expect(getCachedSingleFileMetadata(client, 42)).toBeUndefined();
  } finally {
    client.clear();
    vi.useRealTimers();
  }
});

describe("getCachedGalleryFileMetadata", () => {
  it.each(["batch", "infinite"] as const)(
    "bounds sequential %s lookups near the end of 10,000 files with bidirectional prefetch",
    (shape) => {
      const client = createQueryClient();
      let inspectedFiles = 0;
      const files = Array.from({ length: 10_000 }, (_, index) => ({
        ...metadata(index + 1),
        get file_id() {
          inspectedFiles++;
          return index + 1;
        },
      }));
      const key =
        shape === "batch"
          ? ["getFilesMetadata", files.map((_, index) => index + 1), false]
          : getInfiniteFileMetadataQueryKey(files.map((_, index) => index + 1));
      client.setQueryData(
        key,
        shape === "batch"
          ? { metadata: files }
          : {
              pages: Array.from(
                { length: Math.ceil(files.length / 128) },
                (_, index) => [
                  { metadata: files.slice(index * 128, (index + 1) * 128) },
                  { metadata: [] },
                ],
              ).flat(),
              pageParams: [],
            },
      );
      try {
        inspectedFiles = 0;
        expect(getCachedGalleryFileMetadata(client, 10_000)).toBeUndefined();
        expect(inspectedFiles).toBeLessThanOrEqual(64);
        for (let fileId = 1; fileId <= 10_000; fileId++) {
          expect(getCachedGalleryFileMetadata(client, fileId)).toBe(
            files[fileId - 1],
          );
        }
        inspectedFiles = 0;
        let lookups = 0;
        for (const direction of [-1, 1]) {
          for (let step = 0; step < 300; step++) {
            const current = direction === -1 ? 9_999 - step : 9_700 + step;
            for (const fileId of [current, current - 1, current + 1]) {
              expect(getCachedGalleryFileMetadata(client, fileId)).toBe(
                files[fileId - 1],
              );
              lookups++;
            }
          }
        }
        expect(inspectedFiles).toBeLessThan(lookups * 12);
      } finally {
        client.clear();
      }
    },
  );

  it.each(["batch", "infinite"] as const)(
    "misses distant %s lookups and reads replacement data instead of a stale hint",
    (shape) => {
      const client = createQueryClient();
      const files = Array.from({ length: 100 }, (_, index) =>
        metadata(index + 1),
      );
      const key =
        shape === "batch"
          ? ["getFilesMetadata", [1, 100], false]
          : getInfiniteFileMetadataQueryKey([1, 100]);
      const setFiles = (nextFiles: Array<FileMetadata>) =>
        client.setQueryData(
          key,
          shape === "batch"
            ? { metadata: nextFiles }
            : {
                pages: [
                  { metadata: nextFiles.slice(0, 50) },
                  { metadata: nextFiles.slice(50) },
                ],
                pageParams: [0, 50],
              },
        );
      try {
        setFiles(files);
        expect(getCachedGalleryFileMetadata(client, 100)).toBeUndefined();
        expect(getCachedGalleryFileMetadata(client, 1)).toBe(files[0]);
        expect(getCachedGalleryFileMetadata(client, 99)).toBeUndefined();
        expect(getCachedGalleryFileMetadata(client, 999)).toBeUndefined();
        const updated = metadata(99, false);
        setFiles([
          updated,
          ...files.filter((file) => file.file_id !== 99),
          metadata(101),
        ]);
        expect(getCachedGalleryFileMetadata(client, 99)).toEqual(updated);
        expect(getCachedGalleryFileMetadata(client, 100)).toBeUndefined();
        expect(getCachedGalleryFileMetadata(client, 101)).toBeUndefined();
      } finally {
        client.clear();
      }
    },
  );

  it("limits work across empty pages and multiple gallery queries", () => {
    const client = createQueryClient();
    let inspectedPages = 0;
    try {
      for (let gallery = 0; gallery < 20; gallery++) {
        client.setQueryData(getInfiniteFileMetadataQueryKey([gallery]), {
          pages: Array.from({ length: 1_000 }, () => ({
            get metadata() {
              inspectedPages++;
              return [];
            },
          })),
          pageParams: [],
        });
      }
      inspectedPages = 0;
      expect(getCachedGalleryFileMetadata(client, 999)).toBeUndefined();
      expect(inspectedPages).toBeLessThanOrEqual(128);
    } finally {
      client.clear();
    }
  });

  it("uses the newest full metadata across batches and infinite gallery pages", () => {
    const client = createQueryClient();
    const older = metadata(42);
    const newer = metadata(42, false);
    client.setQueryData(
      ["getFilesMetadata", [42], false],
      { metadata: [older] },
      { updatedAt: 100 },
    );
    client.setQueryData(
      getInfiniteFileMetadataQueryKey([41, 42]),
      {
        pages: [{ metadata: [metadata(41)] }, { metadata: [newer] }],
        pageParams: [0, 1],
      },
      { updatedAt: 200 },
    );
    expect(getCachedGalleryFileMetadata(client, 42)).toBe(newer);
    expect(getCachedGalleryFileMetadata(client, 43)).toBeUndefined();
    expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
    client.clear();
  });

  it("ignores basic-only and invalidated gallery caches", () => {
    const client = createQueryClient();
    client.setQueryData(["getFilesMetadata", [42], true], {
      metadata: [metadata(42)],
    });
    client.setQueryData(getInfiniteFileMetadataQueryKey([42], true), {
      pages: [{ metadata: [metadata(42)] }],
      pageParams: [0],
    });
    const invalidatedKey = getInfiniteFileMetadataQueryKey([42]);
    client.setQueryData(invalidatedKey, {
      pages: [{ metadata: [metadata(42)] }],
      pageParams: [0],
    });
    void client.invalidateQueries({
      queryKey: invalidatedKey,
      refetchType: "none",
    });
    expect(getCachedGalleryFileMetadata(client, 42)).toBeUndefined();
    client.clear();
  });
});

describe("updateFileMetadataCaches", () => {
  it("keeps full ID lookup for exact action readers after a nearby miss", () => {
    const client = createQueryClient();
    const files = Array.from({ length: 10_000 }, (_, index) =>
      metadata(index + 1),
    );
    const key = getInfiniteFileMetadataQueryKey(
      files.map((file) => file.file_id),
    );
    client.setQueryData(key, {
      pages: [{ metadata: files }],
      pageParams: [0],
    });
    try {
      expect(getCachedGalleryFileMetadata(client, 10_000)).toBeUndefined();
      expect(getCachedInfiniteFileMetadata(client, 10_000, key)).toBe(
        files[9_999],
      );
      expect(getCachedGalleryFileMetadata(client, 9_999)).toBe(files[9_998]);
      expect(getCachedInfiniteFileMetadata(client, 1, key)).toBe(files[0]);
    } finally {
      client.clear();
    }
  });

  it("reads only the selected infinite metadata query and sees later cache changes", () => {
    const queryClient = createQueryClient();
    const key = getInfiniteFileMetadataQueryKey([41, 42]);
    const file = metadata(42);
    queryClient.setQueryData(key, {
      pages: [{ metadata: [metadata(41)] }, { metadata: [file] }],
      pageParams: [0, 1],
    });
    expect(key).toEqual([
      "infiniteGetFilesMetadata",
      fileIdsFingerprint([41, 42]),
      false,
    ]);
    expect(getCachedInfiniteFileMetadata(queryClient, 42, key)).toBe(file);
    const updated = { ...file, is_inbox: false };
    queryClient.setQueryData(key, {
      pages: [{ metadata: [updated] }],
      pageParams: [0],
    });
    expect(getCachedInfiniteFileMetadata(queryClient, 42, key)).toEqual(
      updated,
    );
    expect(getCachedInfiniteFileMetadata(queryClient, 43, key)).toBeUndefined();
    const otherKey = getInfiniteFileMetadataQueryKey([42]);
    expect(
      getCachedInfiniteFileMetadata(queryClient, 42, otherKey),
    ).toBeUndefined();
    expect(queryClient.getQueryState(otherKey)).toBeUndefined();
    expect(
      queryClient.getQueryState(["getSingleFileMetadata", 42]),
    ).toBeUndefined();
  });

  it("reads the selected single-file source without borrowing or creating other cache data", () => {
    const queryClient = createQueryClient();
    const file = metadata(42);
    queryClient.setQueryData(["getFilesMetadata", [42], false], {
      metadata: [file],
    });
    expect(getCachedSingleFileMetadata(queryClient, 42)).toBeUndefined();
    expect(
      queryClient.getQueryState(["getSingleFileMetadata", 42]),
    ).toBeUndefined();
    queryClient.setQueryData(["getSingleFileMetadata", 42], file);
    expect(getCachedSingleFileMetadata(queryClient, 42)).toBe(file);
  });

  it("fingerprints the full file ID order", () => {
    expect(fileIdsFingerprint([1, 2, 3, 4])).toEqual(
      fileIdsFingerprint([1, 2, 3, 4]),
    );
    expect(fileIdsFingerprint([1, 2, 3, 4])).not.toEqual(
      fileIdsFingerprint([1, 9, 8, 4]),
    );
    expect(fileIdsFingerprint([1, 2, 3, 4])).not.toEqual(
      fileIdsFingerprint([4, 3, 2, 1]),
    );
  });

  it("updates single file metadata queries", () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(["getSingleFileMetadata", 1], metadata(1));
    queryClient.setQueryData(["getSingleFileMetadata", 2], metadata(2));

    updateFileMetadataCaches(queryClient, [1], (meta) => ({
      ...meta,
      is_inbox: false,
    }));

    expect(
      queryClient.getQueryData<FileMetadata>(["getSingleFileMetadata", 1])
        ?.is_inbox,
    ).toBe(false);
    expect(
      queryClient.getQueryData<FileMetadata>(["getSingleFileMetadata", 2])
        ?.is_inbox,
    ).toBe(true);
  });

  it("updates matching getFilesMetadata entries without cloning unchanged query data", () => {
    const queryClient = createQueryClient();
    const unchangedMetadata = [metadata(3), metadata(4)];
    const changedMetadata = [metadata(1), metadata(2)];
    const unchangedData = { metadata: unchangedMetadata };
    const changedData = { metadata: changedMetadata };

    queryClient.setQueryData(
      ["getFilesMetadata", [3, 4], false],
      unchangedData,
    );
    queryClient.setQueryData(["getFilesMetadata", [1, 2], false], changedData);

    updateFileMetadataCaches(queryClient, [2], (meta) => ({
      ...meta,
      is_inbox: false,
    }));

    const nextUnchangedData = queryClient.getQueryData<{
      metadata: Array<FileMetadata>;
    }>(["getFilesMetadata", [3, 4], false]);
    const nextChangedData = queryClient.getQueryData<{
      metadata: Array<FileMetadata>;
    }>(["getFilesMetadata", [1, 2], false]);

    expect(nextUnchangedData).toBe(unchangedData);
    expect(nextChangedData).not.toBe(changedData);
    expect(nextChangedData?.metadata).not.toBe(changedMetadata);
    expect(nextChangedData?.metadata[0]).toBe(changedMetadata[0]);
    expect(nextChangedData?.metadata[1].is_inbox).toBe(false);
  });

  it("does not clone matching getFilesMetadata data when updater returns the same object", () => {
    const queryClient = createQueryClient();
    const cachedMetadata = [metadata(1, false), metadata(2)];
    const cachedData = { metadata: cachedMetadata };

    queryClient.setQueryData(["getFilesMetadata", [1, 2], false], cachedData);

    updateFileMetadataCaches(queryClient, [1], (meta) =>
      meta.is_inbox === false ? meta : { ...meta, is_inbox: false },
    );

    expect(queryClient.getQueryData(["getFilesMetadata", [1, 2], false])).toBe(
      cachedData,
    );
  });

  it("updates only infinite metadata pages containing affected files", () => {
    const queryClient = createQueryClient();
    const firstPage = { metadata: [metadata(1), metadata(2)], nextCursor: 2 };
    const secondPage = { metadata: [metadata(3), metadata(4)] };
    const infiniteData = {
      pages: [firstPage, secondPage],
      pageParams: [0, 2],
    };

    queryClient.setQueryData(
      [
        "infiniteGetFilesMetadata",
        fileIdsFingerprint([1, 2, 3, 4]),
        false,
        128,
      ],
      infiniteData,
    );

    updateFileMetadataCaches(queryClient, [3], (meta) => ({
      ...meta,
      is_inbox: false,
    }));

    const nextData = queryClient.getQueryData<typeof infiniteData>([
      "infiniteGetFilesMetadata",
      fileIdsFingerprint([1, 2, 3, 4]),
      false,
      128,
    ]);

    expect(nextData).not.toBe(infiniteData);
    expect(nextData?.pages).not.toBe(infiniteData.pages);
    expect(nextData?.pages[0]).toBe(firstPage);
    expect(nextData?.pages[1]).not.toBe(secondPage);
    expect(nextData?.pages[1].metadata[0].is_inbox).toBe(false);
    expect(nextData?.pages[1].metadata[1]).toBe(secondPage.metadata[1]);
  });

  it("does not clone infinite metadata data when updater returns the same object", () => {
    const queryClient = createQueryClient();
    const infiniteData = {
      pages: [{ metadata: [metadata(1, false)] }],
      pageParams: [0],
    };
    const queryKey = [
      "infiniteGetFilesMetadata",
      fileIdsFingerprint([1]),
      false,
      128,
    ];

    queryClient.setQueryData(queryKey, infiniteData);

    updateFileMetadataCaches(queryClient, [1], (meta) =>
      meta.is_inbox === false ? meta : { ...meta, is_inbox: false },
    );

    expect(queryClient.getQueryData(queryKey)).toBe(infiniteData);
  });

  it("does not update stale inactive infinite metadata queries", () => {
    const queryClient = createQueryClient();
    const infiniteData = {
      pages: [{ metadata: [metadata(1)] }],
      pageParams: [0],
    };
    const queryKey = [
      "infiniteGetFilesMetadata",
      fileIdsFingerprint([1]),
      false,
      128,
    ];

    queryClient.setQueryData(queryKey, infiniteData);
    queryClient.invalidateQueries({ queryKey, refetchType: "none" });

    updateFileMetadataCaches(queryClient, [1], (meta) => ({
      ...meta,
      is_inbox: false,
    }));

    expect(queryClient.getQueryData(queryKey)).toBe(infiniteData);
  });
});
