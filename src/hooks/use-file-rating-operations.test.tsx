// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileRatingOperations } from "./use-file-rating-operations";
import { useFileManagementOperations } from "./use-file-management-operations";
import type { RatingMetadataReader } from "./use-file-rating-operations";
import type { ReactNode } from "react";
import type {
  RatingExecution,
  RatingExecutor,
  RatingOperation,
  RatingTarget,
} from "@/lib/file-rating-operations";
import type {
  RatingServiceInfo,
  ServiceInfo,
  SetRatingOptions,
} from "@/integrations/hydrus-api/models";
import { useSetRatingMutation } from "@/integrations/hydrus-api/queries/ratings";
import { ServiceType } from "@/integrations/hydrus-api/models";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";

const mocks = vi.hoisted(() => {
  const serviceQuery: {
    status: "pending" | "error" | "success";
    data: { services: Record<string, ServiceInfo> } | undefined;
  } = { status: "success", data: { services: {} } };
  return {
    serviceQuery,
    setRating: vi.fn<(options: SetRatingOptions) => Promise<void>>(),
    archive: vi.fn<() => Promise<void>>(),
    canEdit: true,
    permissionsFetched: true,
    readOnly: new Set<string>(),
    error: vi.fn(),
  };
});
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  setRating: mocks.setRating,
  archiveFiles: mocks.archive,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canEdit,
    isFetched: mocks.permissionsFetched,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => mocks.serviceQuery,
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => mocks.readOnly,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

const services = {
  favorite: {
    name: "Favourites",
    type_pretty: "like",
    type: ServiceType.RATING_LIKE,
    star_shape: "heart",
  },
  stars: {
    name: "Stars",
    type_pretty: "numerical",
    type: ServiceType.RATING_NUMERICAL,
    star_shape: "fat star",
    min_stars: 0,
    max_stars: 5,
  },
  count: {
    name: "Count",
    type_pretty: "inc/dec",
    type: ServiceType.RATING_INC_DEC,
    star_shape: "incDecServiceIcon",
  },
} satisfies Record<string, RatingServiceInfo>;
let queryClient: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canEdit = true;
  mocks.permissionsFetched = true;
  mocks.readOnly = new Set();
  mocks.serviceQuery = { status: "success", data: { services } };
  mocks.setRating.mockResolvedValue(undefined);
  mocks.archive.mockResolvedValue(undefined);
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
});
afterEach(() => {
  cleanup();
  queryClient.clear();
});

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

function pendingRequest() {
  let resolve: (() => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<void>((finish, fail) => {
    resolve = finish;
    reject = fail;
  });
  return {
    promise,
    resolve: () => {
      if (!resolve) throw new Error("Missing request resolver");
      resolve();
    },
    reject: (error: Error) => {
      if (!reject) throw new Error("Missing request rejection handler");
      reject(error);
    },
  };
}

function setup(
  readMetadata: RatingMetadataReader = getCachedSingleFileMetadata,
) {
  const hook = renderHook(() => useFileRatingOperations(readMetadata), {
    wrapper: Wrapper,
  });
  const execute = (operation: RatingOperation, target: RatingTarget) => {
    let result: RatingExecution | undefined;
    act(() => {
      result = hook.result.current.execute(operation, target.file_id);
    });
    if (!result) throw new Error("Missing execution result");
    return result;
  };
  return { ...hook, execute };
}

function cachedTarget() {
  const target = queryClient.getQueryData<RatingTarget>([
    "getSingleFileMetadata",
    42,
  ]);
  if (!target) throw new Error("Missing cached target");
  return target;
}

function dispatch(
  execute: RatingExecutor,
  operation: RatingOperation,
  fileId = 42,
) {
  let result: RatingExecution | undefined;
  act(() => {
    result = execute(operation, fileId);
  });
  if (result?.status !== "dispatched") throw new Error("Not dispatched");
  return result;
}

async function complete(execution: ReturnType<typeof dispatch>) {
  await act(async () => {
    expect(await execution.completion).toEqual({ status: "succeeded" });
  });
}

test.each(["single", "batch", "infinite"] as const)(
  "retained actions read the %s source live for consecutive increments",
  async (source) => {
    const metadata = { file_id: 42, ratings: { count: 3 } };
    let readMetadata: RatingMetadataReader;
    switch (source) {
      case "single":
        queryClient.setQueryData(["getSingleFileMetadata", 42], metadata);
        readMetadata = getCachedSingleFileMetadata;
        break;
      case "batch": {
        const key = ["getFilesMetadata", [42], false];
        queryClient.setQueryData(key, { metadata: [metadata] });
        readMetadata = (client, fileId) =>
          client
            .getQueryData<{ metadata: Array<RatingTarget> }>(key)
            ?.metadata.find((file) => file.file_id === fileId);
        break;
      }
      case "infinite": {
        const key = ["infiniteGetFilesMetadata", "gallery", false];
        queryClient.setQueryData(key, {
          pages: [{ metadata: [metadata] }],
          pageParams: [0],
        });
        readMetadata = (client, fileId) =>
          client
            .getQueryData<{ pages: Array<{ metadata: Array<RatingTarget> }> }>(
              key,
            )
            ?.pages.flatMap((page) => page.metadata)
            .find((file) => file.file_id === fileId);
        break;
      }
      default:
        source satisfies never;
        throw new Error("Unhandled metadata source");
    }
    const { result } = setup(readMetadata);
    const retainedExecute = result.current.execute;
    const retainedAvailability = result.current.getAvailability;
    const operation: RatingOperation = {
      type: "adjust",
      serviceKey: "count",
      delta: 1,
    };
    const first = dispatch(retainedExecute, operation);
    expect(first.previousValue).toBe(3);
    await complete(first);
    expect(retainedAvailability(operation, 42)).toMatchObject({
      status: "ready",
      value: 5,
      previousValue: 4,
    });
    const second = dispatch(retainedExecute, operation);
    expect(second.previousValue).toBe(4);
    await complete(second);
    expect(
      mocks.setRating.mock.calls.map(([options]) => options.rating),
    ).toEqual([4, 5]);
    expect(readMetadata(queryClient, 42)?.ratings?.count).toBe(5);
    if (source !== "single") {
      expect(
        queryClient.getQueryState(["getSingleFileMetadata", 42]),
      ).toBeUndefined();
    }
  },
);

test.each([
  ["favorite", false, true],
  ["stars", 2, 4],
] as const)(
  "a retained %s setter does not infer a no-op from an earlier render",
  async (serviceKey, before, after) => {
    queryClient.setQueryData(["getSingleFileMetadata", 42], {
      file_id: 42,
      ratings: { [serviceKey]: before },
    });
    const { result } = setup();
    const retainedExecute = result.current.execute;
    await complete(
      dispatch(retainedExecute, { type: "set", serviceKey, value: after }),
    );
    const reset = dispatch(retainedExecute, {
      type: "set",
      serviceKey,
      value: before,
    });
    expect(reset.previousValue).toBe(after);
    await complete(reset);
    expect(
      mocks.setRating.mock.calls.map(([options]) => options.rating),
    ).toEqual([after, before]);
    expect(cachedTarget().ratings?.[serviceKey]).toBe(before);
  },
);

test("a gallery action uses its own source even when another cache has different metadata", async () => {
  const key = ["getFilesMetadata", [42], false];
  queryClient.setQueryData(
    key,
    {
      metadata: [{ file_id: 42, ratings: { count: 3 } }],
    },
    { updatedAt: 1 },
  );
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { count: 100 },
  });
  const { result } = setup((client, fileId) =>
    client
      .getQueryData<{ metadata: Array<RatingTarget> }>(key)
      ?.metadata.find((file) => file.file_id === fileId),
  );
  const first = dispatch(result.current.execute, {
    type: "adjust",
    serviceKey: "count",
    delta: 1,
  });
  expect(first.previousValue).toBe(3);
  await complete(first);
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    rating_service_key: "count",
    rating: 4,
  });
});

test("an absolute set does not require the selected source or borrow another source's prior value", async () => {
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { favorite: true },
  });
  const key = ["getFilesMetadata", [42], false];
  const { result } = setup((client, fileId) =>
    client
      .getQueryData<{ metadata: Array<RatingTarget> }>(key)
      ?.metadata.find((file) => file.file_id === fileId),
  );
  const execution = dispatch(result.current.execute, {
    type: "set",
    serviceKey: "favorite",
    value: true,
  });
  expect(execution.previousValue).toBeUndefined();
  await complete(execution);
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    rating_service_key: "favorite",
    rating: true,
  });
  expect(queryClient.getQueryState(key)).toBeUndefined();
});

test("query invalidation is not an additional gate on available source metadata", async () => {
  const key = ["getSingleFileMetadata", 42];
  queryClient.setQueryData(key, { file_id: 42, ratings: { count: 3 } });
  await queryClient.invalidateQueries({ queryKey: key, refetchType: "none" });
  const { result } = setup();
  await complete(
    dispatch(result.current.execute, {
      type: "adjust",
      serviceKey: "count",
      delta: 1,
    }),
  );
  expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    rating_service_key: "count",
    rating: 4,
  });
});

test("retained actions observe rollback before calculating another increment", async () => {
  const error = new Error("Write failed");
  mocks.setRating.mockRejectedValueOnce(error);
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { count: 3 },
  });
  const { result } = setup();
  const retainedExecute = result.current.execute;
  const operation: RatingOperation = {
    type: "adjust",
    serviceKey: "count",
    delta: 1,
  };
  const failed = dispatch(retainedExecute, operation);
  await act(async () => {
    expect(await failed.completion).toEqual({ status: "failed", error });
  });
  const retry = dispatch(retainedExecute, operation);
  expect(retry.previousValue).toBe(3);
  await complete(retry);
  expect(mocks.setRating.mock.calls.map(([options]) => options.rating)).toEqual(
    [4, 4],
  );
});

test("the source reader receives the requested file identity, not the current viewer position", async () => {
  for (const [fileId, count] of [
    [42, 3],
    [43, 7],
  ]) {
    queryClient.setQueryData(["getSingleFileMetadata", fileId], {
      file_id: fileId,
      ratings: { count },
    });
  }
  const { result } = setup();
  const operation: RatingOperation = {
    type: "adjust",
    serviceKey: "count",
    delta: 1,
  };
  await complete(dispatch(result.current.execute, operation, 42));
  await complete(dispatch(result.current.execute, operation, 43));
  expect(
    mocks.setRating.mock.calls.map(([options]) => [
      options.file_id,
      options.rating,
    ]),
  ).toEqual([
    [42, 4],
    [43, 8],
  ]);
});

test.each([
  [{ type: "set", serviceKey: "favorite", value: true }, false, true],
  [{ type: "set", serviceKey: "favorite", value: false }, true, false],
  [{ type: "set", serviceKey: "favorite", value: null }, true, null],
  [{ type: "set", serviceKey: "stars", value: 4 }, null, 4],
  [{ type: "set", serviceKey: "stars", value: null }, 4, null],
  [{ type: "set", serviceKey: "count", value: 0 }, 3, 0],
  [{ type: "adjust", serviceKey: "count", delta: 1 }, 3, 4],
  [{ type: "adjust", serviceKey: "count", delta: -1 }, 3, 2],
] satisfies Array<
  [RatingOperation, boolean | number | null, boolean | number | null]
>)(
  "executes %j as an absolute set-rating request",
  async (operation, previousValue, value) => {
    const target = {
      file_id: 42,
      ratings: { [operation.serviceKey]: previousValue },
    };
    queryClient.setQueryData(["getSingleFileMetadata", 42], target);
    const { execute } = setup();
    const result = execute(operation, target);
    if (result.status !== "dispatched") throw new Error("Not dispatched");
    expect(result.previousValue).toBe(previousValue);
    await act(async () => {
      expect(await result.completion).toEqual({ status: "succeeded" });
    });
    expect(mocks.setRating).toHaveBeenCalledExactlyOnceWith({
      file_id: 42,
      rating_service_key: operation.serviceKey,
      rating: value,
    });
    expect(cachedTarget().ratings?.[operation.serviceKey]).toBe(value);
  },
);

test("unchanged values do not toggle or clear, and unknown adjustments do not guess zero", () => {
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { favorite: true },
  });
  const { execute } = setup();
  expect(
    execute(
      { type: "set", serviceKey: "favorite", value: true },
      { file_id: 42, ratings: { favorite: true } },
    ),
  ).toEqual({ status: "unchanged" });
  expect(
    execute(
      { type: "adjust", serviceKey: "count", delta: -1 },
      { file_id: 42, ratings: {} },
    ),
  ).toEqual({ status: "unchanged" });
  expect(
    execute({ type: "adjust", serviceKey: "count", delta: 1 }, { file_id: 43 }),
  ).toMatchObject({ status: "unavailable", reason: "metadata-required" });
  expect(mocks.setRating).not.toHaveBeenCalled();
});

test("coordinates pending writes across executor instances before re-render", async () => {
  const request = pendingRequest();
  mocks.setRating.mockReturnValueOnce(request.promise);
  const first = setup();
  const second = setup();
  const a = first.execute(
    { type: "set", serviceKey: "favorite", value: true },
    { file_id: 42 },
  );
  const blocked = second.execute(
    { type: "set", serviceKey: "favorite", value: false },
    { file_id: 42 },
  );
  expect(blocked).toMatchObject({ status: "unavailable", reason: "pending" });
  const b = second.execute(
    { type: "set", serviceKey: "stars", value: 4 },
    { file_id: 42 },
  );
  const c = second.execute(
    { type: "set", serviceKey: "favorite", value: true },
    { file_id: 43 },
  );
  if (
    a.status !== "dispatched" ||
    b.status !== "dispatched" ||
    c.status !== "dispatched"
  ) {
    throw new Error("Independent rating targets should dispatch");
  }
  await waitFor(() =>
    expect(second.result.current.isPending("favorite", 42)).toBe(true),
  );
  const completions = [a.completion, b.completion, c.completion];
  await act(async () => {
    request.resolve();
    await Promise.all(completions);
  });
  await waitFor(() =>
    expect(second.result.current.isPending("favorite", 42)).toBe(false),
  );
  expect(mocks.setRating).toHaveBeenCalledTimes(3);
});

test("pending ratings do not lock Archive on the same file", async () => {
  const request = pendingRequest();
  mocks.setRating.mockReturnValueOnce(request.promise);
  const ratings = setup();
  const management = renderHook(
    () => useFileManagementOperations(getCachedSingleFileMetadata),
    {
      wrapper: Wrapper,
    },
  );
  const rating = ratings.execute(
    { type: "set", serviceKey: "favorite", value: true },
    { file_id: 42 },
  );
  const archive = management.result.current.execute("archive", 42);
  if (rating.status !== "dispatched" || archive.status !== "dispatched")
    throw new Error("Not dispatched");
  const completions = [rating.completion, archive.completion];
  await act(async () => {
    request.resolve();
    await Promise.all(completions);
  });
  expect(mocks.archive).toHaveBeenCalledWith({ file_id: 42 });
});

test("rolls back failed optimistic ratings so the real cached target can be retried", async () => {
  const error = new Error("Hydrus rejected the write");
  mocks.setRating.mockRejectedValueOnce(error);
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { favorite: false },
  });
  const { execute } = setup();
  const operation: RatingOperation = {
    type: "set",
    serviceKey: "favorite",
    value: true,
  };
  const failed = execute(operation, cachedTarget());
  if (failed.status !== "dispatched") throw new Error("Not dispatched");
  await act(async () => {
    expect(await failed.completion).toEqual({ status: "failed", error });
  });
  expect(cachedTarget().ratings?.favorite).toBe(false);
  expect(mocks.error).toHaveBeenCalledWith("Could not set file rating", {
    description: error.message,
  });
  const retry = execute(operation, cachedTarget());
  if (retry.status !== "dispatched")
    throw new Error("Retry was incorrectly treated as unchanged");
  await act(async () => {
    expect(await retry.completion).toEqual({ status: "succeeded" });
  });
  expect(mocks.setRating).toHaveBeenCalledTimes(2);
});

test("rollback preserves concurrent service changes across single, batch, and infinite caches", async () => {
  const request = pendingRequest();
  mocks.setRating.mockReturnValueOnce(request.promise);
  const metadata = { file_id: 42, ratings: { favorite: false, stars: 1 } };
  const singleKey = ["getSingleFileMetadata", 42];
  const batchKey = ["getFilesMetadata", [42], false];
  const infiniteKey = ["infiniteGetFilesMetadata", "fixture", false];
  queryClient.setQueryData(singleKey, metadata);
  queryClient.setQueryData(batchKey, { metadata: [metadata] });
  queryClient.setQueryData(infiniteKey, {
    pages: [{ metadata: [metadata] }],
    pageParams: [0],
  });
  const { execute } = setup();
  const like = execute(
    { type: "set", serviceKey: "favorite", value: true },
    metadata,
  );
  await waitFor(() => expect(cachedTarget().ratings?.favorite).toBe(true));
  const stars = execute(
    { type: "set", serviceKey: "stars", value: 4 },
    cachedTarget(),
  );
  if (like.status !== "dispatched" || stars.status !== "dispatched")
    throw new Error("Not dispatched");
  await act(async () => {
    await stars.completion;
  });
  await act(async () => {
    request.reject(new Error("Like failed"));
    await like.completion;
  });
  expect(cachedTarget().ratings).toEqual({ favorite: false, stars: 4 });
  expect(queryClient.getQueryData(batchKey)).toMatchObject({
    metadata: [{ ratings: { favorite: false, stars: 4 } }],
  });
  expect(queryClient.getQueryData(infiniteKey)).toMatchObject({
    pages: [{ metadata: [{ ratings: { favorite: false, stars: 4 } }] }],
  });
});

test("unchanged cache copies do not become the rollback baseline for changed copies", async () => {
  mocks.setRating.mockRejectedValueOnce(new Error("Failed"));
  const target = { file_id: 42, ratings: { favorite: false } };
  const batchKey = ["getFilesMetadata", [42], false];
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { favorite: true },
  });
  queryClient.setQueryData(batchKey, { metadata: [target] });
  const { execute } = setup((client, fileId) =>
    client
      .getQueryData<{ metadata: Array<RatingTarget> }>(batchKey)
      ?.metadata.find((metadata) => metadata.file_id === fileId),
  );
  const result = execute(
    { type: "set", serviceKey: "favorite", value: true },
    target,
  );
  if (result.status !== "dispatched") throw new Error("Not dispatched");
  await act(async () => {
    await result.completion;
  });
  expect(queryClient.getQueryData(batchKey)).toMatchObject({
    metadata: [{ ratings: { favorite: false } }],
  });
});

test("rollback restores unknown ratings instead of inventing an unrated map", async () => {
  mocks.setRating.mockRejectedValueOnce(new Error("Failed"));
  queryClient.setQueryData(["getSingleFileMetadata", 42], { file_id: 42 });
  const { execute } = setup();
  const result = execute(
    { type: "set", serviceKey: "favorite", value: true },
    cachedTarget(),
  );
  if (result.status !== "dispatched") throw new Error("Not dispatched");
  expect(result.previousValue).toBeUndefined();
  await act(async () => {
    await result.completion;
  });
  expect(cachedTarget().ratings).toBeUndefined();
});

test("rollback does not overwrite a newer different rating value", async () => {
  const request = pendingRequest();
  mocks.setRating.mockReturnValueOnce(request.promise);
  const key = ["getSingleFileMetadata", 42];
  queryClient.setQueryData(key, { file_id: 42, ratings: { favorite: false } });
  const { execute } = setup();
  const result = execute(
    { type: "set", serviceKey: "favorite", value: true },
    cachedTarget(),
  );
  if (result.status !== "dispatched") throw new Error("Not dispatched");
  await waitFor(() => expect(cachedTarget().ratings?.favorite).toBe(true));
  queryClient.setQueryData(key, { file_id: 42, ratings: { favorite: null } });
  await act(async () => {
    request.reject(new Error("Failed"));
    await result.completion;
  });
  expect(cachedTarget().ratings?.favorite).toBeNull();
});

test("unavailable values, services, permissions, and read-only settings never send a write", () => {
  const { execute, rerender } = setup();
  expect(
    execute({ type: "set", serviceKey: "stars", value: 6 }, { file_id: 42 }),
  ).toMatchObject({ status: "unavailable", reason: "invalid-rating" });
  mocks.canEdit = false;
  rerender();
  expect(
    execute(
      { type: "set", serviceKey: "favorite", value: true },
      { file_id: 42 },
    ),
  ).toMatchObject({ status: "unavailable", reason: "missing-permission" });
  mocks.canEdit = true;
  mocks.readOnly = new Set(["favorite"]);
  rerender();
  expect(
    execute(
      { type: "set", serviceKey: "favorite", value: true },
      { file_id: 42 },
    ),
  ).toMatchObject({ status: "unavailable", reason: "read-only-service" });
  expect(mocks.setRating).not.toHaveBeenCalled();
});

test("the underlying mutation rejects a read-only write instead of reporting success", async () => {
  mocks.readOnly = new Set(["favorite"]);
  const { result } = renderHook(useSetRatingMutation, { wrapper: Wrapper });
  await act(async () => {
    await expect(
      result.current.mutateAsync({
        file_id: 42,
        rating_service_key: "favorite",
        rating: true,
      }),
    ).rejects.toThrow("The selected rating service is read-only.");
  });
  expect(mocks.setRating).not.toHaveBeenCalled();
});
