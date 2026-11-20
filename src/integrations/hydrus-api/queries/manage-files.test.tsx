// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useImagePreviewUrl } from "@/hooks/use-url-with-api-key";
import { getFileMetadata } from "../api-client";
import {
  getCachedSingleFileMetadata,
  getInfiniteFileMetadataQueryKey,
  seedSingleFileMetadata,
} from "./file-metadata-cache";
import { singleFileMetadataOptions } from "./file-metadata-query-options";
import { useGetSingleFileMetadata } from "./manage-files";
import type { ReactNode } from "react";
import type { FileMetadata, GetFileMetadataResponse } from "../models";

vi.mock("../api-client", () => ({ getFileMetadata: vi.fn() }));
vi.mock("@/stores/theme-store", () => ({
  useActiveTheme: () => "light",
}));
vi.mock("../hydrus-config-store", () => ({
  useIsApiConfigured: () => true,
  useApiEndpoint: () => "http://hydrus.test",
  useApiAccessKey: () => "test-access",
  useApiSessionKey: () => "test-session",
  useAuthWithSessionKey: () => false,
}));
vi.mock("../clients/session-key-client", () => ({
  refreshSessionKey: vi.fn(),
}));
vi.mock("@/stores/file-viewer-settings-store", () => ({
  useResizeInitialImage: () => true,
  useInitialPreviewQuality: () => 95,
}));

const file: FileMetadata = {
  file_id: 42,
  duration: null,
  ext: "png",
  filetype_enum: 1,
  filetype_forced: false,
  filetype_human: "PNG",
  has_audio: false,
  hash: "fixture",
  height: 2000,
  width: 4000,
  mime: "image/png",
  num_frames: 1,
  num_words: null,
  size: 1000,
};
let client: QueryClient;
let finishRequest: (response: GetFileMetadataResponse) => void;
let failRequest: (error: Error) => void;

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(window.screen, "width", "get").mockReturnValue(1920);
  vi.spyOn(window.screen, "height", "get").mockReturnValue(1080);
  vi.stubGlobal("devicePixelRatio", 1);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  vi.mocked(getFileMetadata).mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        finishRequest = resolve;
        failRequest = reject;
      }),
  );
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function seedGallery(...metadata: Array<FileMetadata>) {
  client.setQueryData(
    getInfiniteFileMetadataQueryKey(metadata.map((entry) => entry.file_id)),
    { pages: [{ metadata }], pageParams: [0] },
  );
}

async function finish(metadata: FileMetadata) {
  await act(() => {
    finishRequest({ version: 96, hydrus_version: 692, metadata: [metadata] });
    return Promise.resolve();
  });
}

test.each(["direct", "lookup"] as const)(
  "%s gallery data refreshes once and keeps the optimized image URL",
  async (source) => {
    if (source === "direct") seedSingleFileMetadata(client, file);
    else seedGallery(file);
    const search = vi.spyOn(client.getQueryCache(), "findAll");
    const { result } = renderHook(
      () => {
        const query = useGetSingleFileMetadata(42);
        const image = useImagePreviewUrl(42, query.data);
        return { query, url: image.url };
      },
      { wrapper },
    );
    expect(result.current.query.data).toBe(file);
    expect(result.current.query.isFetching).toBe(true);
    expect(getCachedSingleFileMetadata(client, 42)).toBe(file);
    expect(getFileMetadata).toHaveBeenCalledExactlyOnceWith([42]);
    if (source === "direct") expect(search).not.toHaveBeenCalled();
    const initialUrl = result.current.url;
    expect(new URL(initialUrl).pathname).toBe("/get_files/render");

    const fresh = { ...file, is_inbox: false };
    await finish(fresh);
    await waitFor(() => expect(result.current.query.isFetching).toBe(false));
    expect(result.current.query.data).toEqual(fresh);
    expect(result.current.url).toBe(initialUrl);
    renderHook(() => useGetSingleFileMetadata(42), { wrapper });
    expect(getFileMetadata).toHaveBeenCalledOnce();
  },
);

test.each(["direct", "lookup"] as const)(
  "reuses %s gallery data when a single-file prefetch is already in flight",
  async (source) => {
    if (source === "lookup") seedGallery(file);
    const prefetch = client.prefetchQuery(singleFileMetadataOptions(42));
    if (source === "direct") seedSingleFileMetadata(client, file);
    const { result } = renderHook(() => useGetSingleFileMetadata(42), {
      wrapper,
    });
    expect(result.current.data).toBe(file);
    expect(result.current.isFetching).toBe(true);
    expect(getFileMetadata).toHaveBeenCalledOnce();
    await finish(file);
    await prefetch;
    await waitFor(() => expect(result.current.isFetching).toBe(false));
    expect(getFileMetadata).toHaveBeenCalledOnce();
  },
);

test("prefers the requested gallery file over previous-file placeholder data", async () => {
  client.setQueryData(singleFileMetadataOptions(41).queryKey, {
    ...file,
    file_id: 41,
  });
  seedGallery(file);
  const { result, rerender } = renderHook(
    (fileId) => useGetSingleFileMetadata(fileId, { keepPreviousData: true }),
    { initialProps: 41, wrapper },
  );
  rerender(42);
  expect(result.current.data).toBe(file);
  expect(result.current.data?.file_id).toBe(42);
  await finish(file);
});

test("keeps normal loading and previous-file placeholders when gallery metadata is absent", async () => {
  client.setQueryData(singleFileMetadataOptions(41).queryKey, {
    ...file,
    file_id: 41,
  });
  const { result, rerender } = renderHook(
    (fileId) => ({
      retained: useGetSingleFileMetadata(fileId, { keepPreviousData: true }),
      normal: useGetSingleFileMetadata(fileId),
    }),
    { initialProps: 41, wrapper },
  );
  rerender(42);
  expect(result.current.retained.data?.file_id).toBe(41);
  expect(result.current.retained.isPlaceholderData).toBe(true);
  expect(result.current.normal.isLoading).toBe(true);
  expect(result.current.normal.data).toBeUndefined();
  await finish(file);
});

test("starts fetching without scanning a large gallery when no locality hint matches", async () => {
  let inspectedFiles = 0;
  const files = Array.from({ length: 10_000 }, (_, index) => ({
    ...file,
    get file_id() {
      inspectedFiles++;
      return index === 9_999 ? file.file_id : index + 100;
    },
  }));
  seedGallery(...files);
  inspectedFiles = 0;
  const { result } = renderHook(() => useGetSingleFileMetadata(42), {
    wrapper,
  });
  expect(result.current.data).toBeUndefined();
  expect(result.current.isFetching).toBe(true);
  expect(getFileMetadata).toHaveBeenCalledExactlyOnceWith([42]);
  expect(inspectedFiles).toBeLessThanOrEqual(64);
  await finish(file);
  await waitFor(() => expect(result.current.data).toEqual(file));
});

test("does not replace existing single-file metadata with older gallery data", () => {
  seedGallery(file);
  const fresh = { ...file, is_inbox: false };
  client.setQueryData(singleFileMetadataOptions(42).queryKey, fresh);
  seedSingleFileMetadata(client, file);
  const { result } = renderHook(() => useGetSingleFileMetadata(42), {
    wrapper,
  });
  expect(result.current.data).toEqual(fresh);
  expect(getFileMetadata).not.toHaveBeenCalled();
});

test("surfaces single-file refresh failures instead of treating gallery data as fresh", async () => {
  seedGallery(file);
  const { result } = renderHook(() => useGetSingleFileMetadata(42), {
    wrapper,
  });
  const error = new Error("Metadata refresh failed");
  await act(() => Promise.resolve(failRequest(error)));
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.error).toBe(error);
});
