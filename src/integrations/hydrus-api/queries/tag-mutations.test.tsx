// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ContentUpdateAction, TagStatus } from "../models";
import { useUpdateFileTagsMutation } from "./tags";
import { getInfiniteFileMetadataQueryKey } from "./file-metadata-cache";
import type { ReactNode } from "react";
import type { UpdateFileTagsOptions } from "../models";

const mocks = vi.hoisted(() => ({
  update: vi.fn<(options: UpdateFileTagsOptions) => Promise<void>>(),
  error: vi.fn(),
}));
vi.mock("../api-client", () => ({ updateFileTags: mocks.update }));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.update.mockResolvedValue(undefined);
  client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function setup() {
  return renderHook(useUpdateFileTagsMutation, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
function metadata() {
  return {
    file_id: 42,
    tags: {
      local: {
        display_tags: { [TagStatus.CURRENT]: ["display-only"] },
        storage_tags: { [TagStatus.CURRENT]: ["old", "keep"] },
      },
    },
  };
}

test.each(["single", "batch", "infinite"] as const)(
  "updates %s storage mappings only after a successful batched edit",
  async (source) => {
    const key =
      source === "single"
        ? ["getSingleFileMetadata", 42]
        : source === "batch"
          ? ["getFilesMetadata", [42], false]
          : getInfiniteFileMetadataQueryKey([42]);
    const wrap = (file: ReturnType<typeof metadata>) =>
      source === "single"
        ? file
        : source === "batch"
          ? { metadata: [file] }
          : { pages: [{ metadata: [file] }], pageParams: [0] };
    const original = wrap(metadata());
    client.setQueryData(key, original);
    const searchKey = ["searchFiles", "searchPage", "source"];
    client.setQueryData(searchKey, { file_ids: [42] });
    let resolve: (() => void) | undefined;
    mocks.update.mockReturnValueOnce(
      new Promise<void>((complete) => {
        resolve = complete;
      }),
    );
    const { result } = setup();
    let pending: Promise<void> | undefined;
    act(() => {
      pending = result.current.mutateAsync({
        file_id: 42,
        changes: [
          {
            serviceKey: "local",
            tag: "reviewed",
            action: ContentUpdateAction.ADD,
          },
          {
            serviceKey: "local",
            tag: "old",
            action: ContentUpdateAction.DELETE,
          },
        ],
      });
    });
    await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
    expect(client.getQueryData(key)).toEqual(original);
    expect(result.current.isPending).toBe(true);
    if (!pending) throw new Error("Missing mutation promise");
    const completion = pending;
    await act(async () => {
      if (!resolve) throw new Error("Missing resolver");
      resolve();
      await completion;
    });
    const expected = metadata();
    expected.tags.local.storage_tags[TagStatus.CURRENT] = ["keep", "reviewed"];
    expect(client.getQueryData(key)).toEqual(wrap(expected));
    expect(client.getQueryState(searchKey)?.isInvalidated).toBe(true);
    expect(mocks.error).not.toHaveBeenCalled();
  },
);

test("a failed request leaves cached tags unchanged, reports once, and can be retried", async () => {
  const key = ["getSingleFileMetadata", 42];
  const original = metadata();
  client.setQueryData(key, original);
  let reject: ((error: Error) => void) | undefined;
  mocks.update.mockReturnValueOnce(
    new Promise<void>((_resolve, fail) => {
      reject = fail;
    }),
  );
  const { result } = setup();
  const options = {
    file_id: 42,
    changes: [
      { serviceKey: "local", tag: "failed", action: ContentUpdateAction.ADD },
    ],
  };
  act(() => result.current.mutate(options));
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  expect(client.getQueryData(key)).toEqual(original);
  await act(() => {
    if (!reject) throw new Error("Missing rejection handler");
    reject(new Error("Rejected"));
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(client.getQueryData(key)).toEqual(original);
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "Could not update file tags",
    { description: "Rejected" },
  );
  await act(async () => {
    await result.current.mutateAsync(options);
  });
  expect(mocks.update).toHaveBeenCalledTimes(2);
  const expected = metadata();
  expected.tags.local.storage_tags[TagStatus.CURRENT].push("failed");
  expect(client.getQueryData(key)).toEqual(expected);
});
test("writes do not materialize unknown tag maps as if they were complete metadata", async () => {
  client.setQueryData(["getSingleFileMetadata", 42], { file_id: 42 });
  const { result } = setup();
  await act(async () => {
    await result.current.mutateAsync({
      file_id: 42,
      changes: [
        {
          serviceKey: "local",
          tag: "reviewed",
          action: ContentUpdateAction.ADD,
        },
      ],
    });
  });
  expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual({
    file_id: 42,
  });
});
