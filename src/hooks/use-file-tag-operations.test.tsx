// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileTagOperations } from "./use-file-tag-operations";
import type { ReactNode } from "react";
import type {
  FileTagExecution,
  FileTagOperation,
  FileTagTarget,
} from "@/lib/file-tag-operations";
import type { UpdateFileTagsOptions } from "@/integrations/hydrus-api/models";
import {
  ContentUpdateAction,
  ServiceType,
  TagStatus,
} from "@/integrations/hydrus-api/models";
import {
  getCachedInfiniteFileMetadata,
  getCachedSingleFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";

const mocks = vi.hoisted(() => ({
  update: vi.fn<(options: UpdateFileTagsOptions) => Promise<void>>(),
  error: vi.fn(),
  canTag: true,
  permissionsFetched: true,
  servicesStatus: "success",
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  updateFileTags: mocks.update,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    isFetched: mocks.permissionsFetched,
    hasPermission: () => mocks.canTag,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({
    status: mocks.servicesStatus,
    data: {
      services: {
        local: {
          type: ServiceType.LOCAL_TAG_DOMAIN,
          name: "Tags",
          type_pretty: "local tags",
        },
        other: {
          type: ServiceType.LOCAL_TAG_DOMAIN,
          name: "Other",
          type_pretty: "local tags",
        },
      },
    },
  }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

const add: FileTagOperation = {
  type: "add",
  serviceKey: "local",
  tag: "reviewed",
};
const remove: FileTagOperation = { ...add, type: "remove" };
let client: QueryClient;
function metadata(tags: Array<string> = [], file_id = 42): FileTagTarget {
  return {
    file_id,
    tags: {
      local: { display_tags: {}, storage_tags: { [TagStatus.CURRENT]: tags } },
    },
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canTag = true;
  mocks.permissionsFetched = true;
  mocks.servicesStatus = "success";
  mocks.update.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["getSingleFileMetadata", 42], metadata());
});
afterEach(() => {
  cleanup();
  client.clear();
});
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function setup() {
  return renderHook(() => useFileTagOperations(getCachedSingleFileMetadata), {
    wrapper: Wrapper,
  });
}
function completion(result: FileTagExecution) {
  if (result.status !== "dispatched")
    throw new Error(`Not dispatched: ${result.status}`);
  return result.completion;
}
function deferred() {
  let resolve: (() => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<void>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return {
    promise,
    resolve() {
      if (!resolve) throw new Error("Missing resolver");
      resolve();
    },
    reject(error: Error) {
      if (!reject) throw new Error("Missing rejection handler");
      reject(error);
    },
  };
}
async function dispatch(execute: () => FileTagExecution) {
  let execution: FileTagExecution | undefined;
  act(() => {
    execution = execute();
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await act(async () => {
    expect(await settled).toEqual({ status: "succeeded" });
  });
  return execution;
}

test("one batch filters unchanged edits and captures known prior state", async () => {
  client.setQueryData(
    ["getSingleFileMetadata", 42],
    metadata(["old", "existing"]),
  );
  const { result } = setup();
  const execution = await dispatch(() =>
    result.current.executeBatch(
      [
        add,
        { type: "remove", serviceKey: "local", tag: "old" },
        { type: "add", serviceKey: "local", tag: "existing" },
      ],
      42,
    ),
  );
  expect(mocks.update).toHaveBeenCalledExactlyOnceWith(
    {
      file_id: 42,
      changes: [
        {
          serviceKey: "local",
          tag: "reviewed",
          action: ContentUpdateAction.ADD,
        },
        { serviceKey: "local", tag: "old", action: ContentUpdateAction.DELETE },
      ],
    },
    expect.objectContaining({ mutationKey: ["updateFileTags"] }),
  );
  expect(execution).toMatchObject({
    changes: [
      { operation: add, previousHasTag: false },
      {
        operation: { type: "remove", serviceKey: "local", tag: "old" },
        previousHasTag: true,
      },
    ],
  });
});

test.each(["single", "batch", "infinite"] as const)(
  "retained operations read current %s mappings and preserve existing cache updates",
  async (source) => {
    client.clear();
    const key =
      source === "single"
        ? ["getSingleFileMetadata", 42]
        : source === "batch"
          ? ["getFilesMetadata", [42], false]
          : getInfiniteFileMetadataQueryKey([42]);
    client.setQueryData(
      key,
      source === "single"
        ? metadata()
        : source === "batch"
          ? { metadata: [metadata()] }
          : { pages: [{ metadata: [metadata()] }], pageParams: [0] },
    );
    const unsubscribe =
      source === "infinite"
        ? new QueryObserver(client, {
            queryKey: key,
            staleTime: Infinity,
          }).subscribe(() => {})
        : undefined;
    const { result } = renderHook(
      () =>
        useFileTagOperations((queryClient, fileId) => {
          switch (source) {
            case "single":
              return getCachedSingleFileMetadata(queryClient, fileId);
            case "batch":
              return queryClient
                .getQueryData<{ metadata: Array<FileTagTarget> }>(key)
                ?.metadata.find((item) => item.file_id === fileId);
            case "infinite":
              return getCachedInfiniteFileMetadata(queryClient, fileId, key);
          }
        }),
      { wrapper: Wrapper },
    );
    const { execute } = result.current;
    await dispatch(() => execute(add, 42));
    expect(execute(add, 42)).toEqual({ status: "unchanged" });
    await dispatch(() => execute(remove, 42));
    await dispatch(() => execute(add, 42));
    expect(mocks.update).toHaveBeenCalledTimes(3);
    if (source !== "single")
      expect(
        client.getQueryState(["getSingleFileMetadata", 42]),
      ).toBeUndefined();
    unsubscribe?.();
  },
);

test("pending matching edits block before re-render across executors, while other tags/services/files remain usable", async () => {
  const request = deferred();
  mocks.update.mockReturnValueOnce(request.promise);
  const first = setup();
  const second = setup();
  let execution: FileTagExecution | undefined;
  act(() => {
    execution = first.result.current.execute(add, 42);
    expect(second.result.current.execute(remove, 42)).toMatchObject({
      status: "unavailable",
      reason: "pending",
    });
    expect(
      second.result.current.getAvailability({ ...add, tag: "another" }, 42),
    ).toMatchObject({ status: "ready" });
    expect(
      second.result.current.getAvailability(
        { ...add, serviceKey: "other" },
        42,
      ),
    ).toMatchObject({ status: "ready" });
    expect(second.result.current.getAvailability(add, 43)).toMatchObject({
      status: "ready",
    });
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await waitFor(() =>
    expect(second.result.current.isPending(remove, 42)).toBe(true),
  );
  await act(async () => {
    request.resolve();
    await settled;
  });
  await waitFor(() =>
    expect(second.result.current.isPending(add, 42)).toBe(false),
  );
  expect(mocks.update).toHaveBeenCalledTimes(1);
});

test("numeric-ID batch mutations participate in the same tag guard", async () => {
  const request = deferred();
  const { result } = setup();
  let promise: Promise<void> | undefined;
  act(() => {
    promise = client
      .getMutationCache()
      .build(client, {
        mutationKey: ["updateFileTags"],
        mutationFn: () => request.promise,
      })
      .execute({
        file_ids: [42, 43],
        changes: [
          {
            serviceKey: "local",
            tag: "reviewed",
            action: ContentUpdateAction.ADD,
          },
        ],
      });
  });
  expect(result.current.getAvailability(remove, 42)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  expect(result.current.getAvailability(remove, 43)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  if (!promise) throw new Error("Missing request");
  const settled = promise;
  await act(async () => {
    request.resolve();
    await settled;
  });
});

test.each(["add", "remove"] as const)(
  "unknown %s dispatches best-effort without borrowing another source's prior state",
  async (type) => {
    client.removeQueries({ queryKey: ["getSingleFileMetadata", 42] });
    client.setQueryData(getInfiniteFileMetadataQueryKey([42]), {
      pages: [{ metadata: [metadata(["reviewed"])] }],
      pageParams: [0],
    });
    const { result } = setup();
    const execution = await dispatch(() =>
      result.current.execute({ ...add, type }, 42),
    );
    expect(execution).toMatchObject({
      changes: [{ previousHasTag: undefined }],
    });
  },
);

test("batch validation refuses unsupported and duplicate edits before any dispatch", () => {
  const { result } = setup();
  expect(
    result.current.executeBatch([add, { ...add, serviceKey: "missing" }], 42),
  ).toMatchObject({ status: "unavailable", reason: "service-missing" });
  expect(result.current.executeBatch([add, remove], 42)).toMatchObject({
    status: "unavailable",
    reason: "duplicate-tag",
  });
  expect(result.current.executeBatch([], 42)).toEqual({ status: "unchanged" });
  expect(mocks.update).not.toHaveBeenCalled();
});

test("execution rechecks permission and service state", () => {
  const { result, rerender } = setup();
  mocks.canTag = false;
  rerender();
  expect(result.current.execute(add, 42)).toMatchObject({
    status: "unavailable",
    reason: "missing-permission",
  });
  mocks.canTag = true;
  mocks.servicesStatus = "error";
  rerender();
  expect(result.current.execute(add, 42)).toMatchObject({
    status: "unavailable",
    reason: "services-failed",
  });
  expect(mocks.update).not.toHaveBeenCalled();
});

test("a reader returning another file is a programming error", () => {
  const { result } = renderHook(
    () => useFileTagOperations(() => metadata([], 43)),
    { wrapper: Wrapper },
  );
  expect(() => result.current.execute(add, 42)).toThrow(
    "Tag metadata reader returned a different file.",
  );
});

test.each(["add", "remove"] as const)(
  "failed optimistic %s is rolled back, reported after unmount, and can be retried",
  async (type) => {
    client.setQueryData(
      ["getSingleFileMetadata", 42],
      metadata(type === "add" ? [] : ["reviewed", "other"]),
    );
    const original = client.getQueryData(["getSingleFileMetadata", 42]);
    const request = deferred();
    mocks.update.mockReturnValueOnce(request.promise);
    const owner = setup();
    const operation = { ...add, type };
    let execution: FileTagExecution | undefined;
    act(() => {
      execution = owner.result.current.execute(operation, 42);
    });
    if (!execution) throw new Error("Missing result");
    const settled = completion(execution);
    await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
    owner.unmount();
    const reopened = setup();
    expect(
      reopened.result.current.getAvailability(operation, 42),
    ).toMatchObject({ status: "unavailable", reason: "pending" });
    const error = new Error("Tag update failed");
    await act(async () => {
      request.reject(error);
      expect(await settled).toEqual({ status: "failed", error });
    });
    expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual(
      original,
    );
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not update file tags",
      { description: error.message },
    );
    await dispatch(() => reopened.result.current.execute(operation, 42));
    expect(mocks.update).toHaveBeenCalledTimes(2);
  },
);

test("rollback preserves unrelated concurrent tag updates", async () => {
  const request = deferred();
  mocks.update.mockReturnValueOnce(request.promise);
  client.setQueryData(["getSingleFileMetadata", 42], metadata());
  const { result } = setup();
  let execution: FileTagExecution | undefined;
  act(() => {
    execution = result.current.execute(add, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  await dispatch(() => result.current.execute({ ...add, tag: "keep" }, 42));
  await act(async () => {
    request.reject(new Error("Failed"));
    await settled;
  });
  expect(
    client.getQueryData<FileTagTarget>(["getSingleFileMetadata", 42])?.tags
      ?.local?.storage_tags[TagStatus.CURRENT],
  ).toEqual(["keep"]);
});

test("failed writes leave an unknown tag map unknown", async () => {
  client.setQueryData(["getSingleFileMetadata", 42], { file_id: 42 });
  mocks.update.mockRejectedValueOnce(new Error("Failed"));
  const { result } = setup();
  let execution: FileTagExecution | undefined;
  act(() => {
    execution = result.current.execute(add, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await act(async () => {
    await settled;
  });
  expect(
    client.getQueryData<FileTagTarget>(["getSingleFileMetadata", 42])?.tags,
  ).toBeUndefined();
});

test("optimistic edits do not turn an unknown tag map into fabricated prior state for another action", async () => {
  client.setQueryData(["getSingleFileMetadata", 42], { file_id: 42 });
  const request = deferred();
  mocks.update.mockReturnValueOnce(request.promise);
  const { result } = setup();
  let first: FileTagExecution | undefined;
  act(() => {
    first = result.current.execute(add, 42);
  });
  if (!first) throw new Error("Missing execution");
  const settled = completion(first);
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  const other = await dispatch(() =>
    result.current.execute({ ...add, tag: "another" }, 42),
  );
  expect(other).toMatchObject({ changes: [{ previousHasTag: undefined }] });
  expect(
    client.getQueryData<FileTagTarget>(["getSingleFileMetadata", 42])?.tags,
  ).toBeUndefined();
  await act(async () => {
    request.resolve();
    await settled;
  });
});

test.each(["batch", "infinite"] as const)(
  "failed optimistic edits restore the %s source without requiring a single-file query",
  async (source) => {
    client.clear();
    const key =
      source === "batch"
        ? ["getFilesMetadata", [42], false]
        : getInfiniteFileMetadataQueryKey([42]);
    const original =
      source === "batch"
        ? { metadata: [metadata(["old"])] }
        : { pages: [{ metadata: [metadata(["old"])] }], pageParams: [0] };
    client.setQueryData(key, original);
    const { result } = renderHook(
      () =>
        useFileTagOperations((queryClient, fileId) =>
          source === "batch"
            ? queryClient
                .getQueryData<{ metadata: Array<FileTagTarget> }>(key)
                ?.metadata.find((item) => item.file_id === fileId)
            : getCachedInfiniteFileMetadata(queryClient, fileId, key),
        ),
      { wrapper: Wrapper },
    );
    const request = deferred();
    mocks.update.mockReturnValueOnce(request.promise);
    let execution: FileTagExecution | undefined;
    act(() => {
      execution = result.current.execute(add, 42);
    });
    if (!execution) throw new Error("Missing execution");
    const settled = completion(execution);
    await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
    await act(async () => {
      request.reject(new Error("Failed"));
      await settled;
    });
    expect(client.getQueryData(key)).toEqual(original);
    expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
  },
);

test("rollback leaves a newer different membership for the affected tag untouched", async () => {
  client.setQueryData(["getSingleFileMetadata", 42], metadata(["reviewed"]));
  const request = deferred();
  mocks.update.mockReturnValueOnce(request.promise);
  const { result } = setup();
  let execution: FileTagExecution | undefined;
  act(() => {
    execution = result.current.execute(remove, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  client.setQueryData(
    ["getSingleFileMetadata", 42],
    metadata(["reviewed", "newer"]),
  );
  await act(async () => {
    request.reject(new Error("Failed"));
    await settled;
  });
  expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual(
    metadata(["reviewed", "newer"]),
  );
});

test("pending state is isolated to its query client", async () => {
  const request = deferred();
  mocks.update.mockReturnValueOnce(request.promise);
  const owner = setup();
  const otherClient = new QueryClient();
  otherClient.setQueryData(["getSingleFileMetadata", 42], metadata());
  const other = renderHook(
    () => useFileTagOperations(getCachedSingleFileMetadata),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={otherClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  try {
    let a: FileTagExecution | undefined;
    let b: FileTagExecution | undefined;
    act(() => {
      a = owner.result.current.execute(add, 42);
      b = other.result.current.execute(add, 42);
    });
    if (!a || !b) throw new Error("Missing dispatches");
    const promises = [completion(a), completion(b)];
    await act(async () => {
      request.resolve();
      await Promise.all(promises);
    });
    expect(mocks.update).toHaveBeenCalledTimes(2);
  } finally {
    request.resolve();
    other.unmount();
    otherClient.clear();
  }
});
