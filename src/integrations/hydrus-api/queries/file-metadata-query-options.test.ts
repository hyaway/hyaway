// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, expectTypeOf, test, vi } from "vitest";
import { getFileMetadata } from "../api-client";
import { singleFileMetadataOptions } from "./file-metadata-query-options";
import { getCachedSingleFileMetadata } from "./file-metadata-cache";
import type { FileMetadata } from "../models";

vi.mock("../api-client", () => ({ getFileMetadata: vi.fn() }));

const file: FileMetadata = {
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
};
let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
});
afterEach(() => client.clear());

test("prefetching populates the same typed single-file cache used by the reader", async () => {
  vi.mocked(getFileMetadata).mockResolvedValue({
    version: 96,
    hydrus_version: 692,
    metadata: [file],
  });
  const options = singleFileMetadataOptions(42);
  await client.prefetchQuery({ ...options, staleTime: 30_000 });

  const cached = client.getQueryData(options.queryKey);
  expectTypeOf(cached).toEqualTypeOf<FileMetadata | undefined>();
  expect(options.queryKey).toEqual(["getSingleFileMetadata", 42]);
  expect(cached).toEqual(file);
  expect(getCachedSingleFileMetadata(client, 42)).toBe(cached);
  expect(getFileMetadata).toHaveBeenCalledExactlyOnceWith([42]);

  expect(await client.fetchQuery(options)).toEqual(file);
  expect(getFileMetadata).toHaveBeenCalledOnce();
});

test("a missing file rejects without caching an undefined successful result", async () => {
  vi.mocked(getFileMetadata).mockResolvedValue({
    version: 96,
    hydrus_version: 692,
    metadata: [],
  });
  const options = singleFileMetadataOptions(42);
  await expect(client.fetchQuery(options)).rejects.toThrow("File not found.");
  expect(client.getQueryState(options.queryKey)?.status).toBe("error");
  expect(client.getQueryData(options.queryKey)).toBeUndefined();
});

test("request errors reject with the original error", async () => {
  const error = new Error("Metadata request failed");
  vi.mocked(getFileMetadata).mockRejectedValue(error);
  await expect(client.fetchQuery(singleFileMetadataOptions(42))).rejects.toBe(
    error,
  );
});
