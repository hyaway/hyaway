// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileManagementOperations } from "./use-file-management-operations";
import { useFileRatingOperations } from "./use-file-rating-operations";
import type { ReactNode } from "react";
import type { FileManagementExecution } from "./use-file-management-operations";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useArchiveFilesMutation } from "@/integrations/hydrus-api/queries/manage-files";
import { ServiceType } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  archive: vi.fn<() => Promise<void>>(),
  unarchive: vi.fn<() => Promise<void>>(),
  trash: vi.fn<() => Promise<void>>(),
  untrash: vi.fn<() => Promise<void>>(),
  rate: vi.fn<() => Promise<void>>(),
  error: vi.fn(),
  canManage: true,
  permissionsFetched: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  unarchiveFiles: mocks.unarchive,
  deleteFiles: mocks.trash,
  undeleteFiles: mocks.untrash,
  setRating: mocks.rate,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canManage,
    isFetched: mocks.permissionsFetched,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: true }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({
    status: "success",
    data: {
      services: {
        favorite: {
          name: "Favourites",
          type_pretty: "like",
          type: ServiceType.RATING_LIKE,
          star_shape: "heart",
        },
      },
    },
  }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => new Set<string>(),
}));

let queryClient: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  for (const mutation of [
    mocks.archive,
    mocks.unarchive,
    mocks.trash,
    mocks.untrash,
    mocks.rate,
  ]) {
    mutation.mockResolvedValue(undefined);
  }
  mocks.canManage = true;
  mocks.permissionsFetched = true;
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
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

function setup() {
  const hook = renderHook(useFileManagementOperations, {
    wrapper: Wrapper,
  });
  const execute = (
    operation: FileManagementOperation,
    target: FileManagementTarget,
  ) => {
    let execution: FileManagementExecution | undefined;
    act(() => {
      execution = hook.result.current.execute(operation, target);
    });
    if (!execution) throw new Error("Missing execution result");
    return execution;
  };
  return { ...hook, execute };
}

function pendingRequest() {
  let resolve: (() => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<void>((complete, fail) => {
    resolve = complete;
    reject = fail;
  });
  return {
    promise,
    resolve: () => {
      if (!resolve) throw new Error("Missing request resolver");
      resolve();
    },
    reject: (error: Error) => {
      if (!reject) throw new Error("Missing rejection handler");
      reject(error);
    },
  };
}

test.each([
  ["archive", { is_inbox: true }, "is_inbox", false],
  ["unarchive", { is_inbox: false }, "is_inbox", true],
  ["trash", { is_trashed: false }, "is_trashed", true],
  ["untrash", { is_trashed: true }, "is_trashed", false],
] satisfies Array<
  [
    FileManagementOperation,
    Omit<FileManagementTarget, "file_id">,
    "is_inbox" | "is_trashed",
    boolean,
  ]
>)(
  "%s invokes the explicit mutation and preserves cache updates",
  async (operation, state, field, value) => {
    const target = { file_id: 42, ...state };
    queryClient.setQueryData(["getSingleFileMetadata", 42], target);
    const { execute } = setup();
    const execution = execute(operation, target);
    expect(execution.status).toBe("dispatched");
    if (execution.status !== "dispatched") throw new Error("Not dispatched");
    await act(async () => {
      expect(await execution.completion).toEqual({ status: "succeeded" });
    });
    expect(mocks[operation]).toHaveBeenCalledWith({ file_id: 42 });
    expect(
      queryClient.getQueryData<FileManagementTarget>([
        "getSingleFileMetadata",
        42,
      ])?.[field],
    ).toBe(value);
    for (const other of ["archive", "unarchive", "trash", "untrash"] as const) {
      if (other !== operation) expect(mocks[other]).not.toHaveBeenCalled();
    }
  },
);

test("configured Archive never turns into Unarchive", () => {
  const { execute } = setup();
  expect(execute("archive", { file_id: 42, is_inbox: false })).toEqual({
    status: "unchanged",
  });
  expect(mocks.archive).not.toHaveBeenCalled();
  expect(mocks.unarchive).not.toHaveBeenCalled();
});

test("guards same-file events before re-render without blocking another file", async () => {
  const firstRequest = pendingRequest();
  mocks.archive.mockReturnValueOnce(firstRequest.promise);
  const { result } = setup();
  let first: FileManagementExecution | undefined;
  let second: FileManagementExecution | undefined;
  let otherFile: FileManagementExecution | undefined;
  act(() => {
    const execute = result.current.execute;
    first = execute("archive", { file_id: 42 });
    second = execute("unarchive", { file_id: 42 });
    otherFile = execute("trash", { file_id: 43 });
  });
  expect(second).toMatchObject({ status: "unavailable", reason: "pending" });
  expect(mocks.unarchive).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(result.current.isPending("archive", 42)).toBe(true),
  );
  expect(result.current.isPending("trash", 42)).toBe(false);
  if (first?.status !== "dispatched" || otherFile?.status !== "dispatched") {
    throw new Error("Independent files should dispatch");
  }
  const firstCompletion = first.completion;
  const otherCompletion = otherFile.completion;
  await act(async () => {
    firstRequest.resolve();
    await Promise.all([firstCompletion, otherCompletion]);
  });
  await waitFor(() =>
    expect(result.current.isPending("archive", 42)).toBe(false),
  );
  expect(result.current.getAvailability("unarchive", { file_id: 42 })).toEqual({
    status: "ready",
  });
});

test.each(["archive", "unarchive", "trash", "untrash"] as const)(
  "a pending %s blocks all same-file management requests across executors",
  async (operation) => {
    const request = pendingRequest();
    mocks[operation].mockReturnValueOnce(request.promise);
    const first = setup();
    const second = setup();
    const blocked: Array<FileManagementExecution> = [];
    let active: FileManagementExecution | undefined;
    act(() => {
      active = first.result.current.execute(operation, { file_id: 42 });
      for (const other of [
        "archive",
        "unarchive",
        "trash",
        "untrash",
      ] as const) {
        expect(
          second.result.current.getAvailability(other, { file_id: 42 }),
        ).toMatchObject({ status: "unavailable", reason: "pending" });
        blocked.push(second.result.current.execute(other, { file_id: 42 }));
      }
    });
    expect(blocked).toHaveLength(4);
    for (const result of blocked) {
      expect(result).toMatchObject({
        status: "unavailable",
        reason: "pending",
      });
    }
    await waitFor(() =>
      expect(second.result.current.isPending(operation, 42)).toBe(true),
    );
    for (const other of ["archive", "unarchive", "trash", "untrash"] as const) {
      if (other !== operation) {
        expect(second.result.current.isPending(other, 42)).toBe(false);
        expect(mocks[other]).not.toHaveBeenCalled();
      }
    }
    await waitFor(() => expect(mocks[operation]).toHaveBeenCalledTimes(1));
    if (active?.status !== "dispatched") throw new Error("Not dispatched");
    const completion = active.completion;
    await act(async () => {
      request.resolve();
      await completion;
    });
    await waitFor(() =>
      expect(second.result.current.isPending(operation, 42)).toBe(false),
    );
    expect(
      second.result.current.getAvailability("archive", { file_id: 42 }),
    ).toEqual({ status: "ready" });
  },
);

test.each(["success", "failure"] as const)(
  "pending ownership survives executor unmount and releases after %s",
  async (outcome) => {
    const request = pendingRequest();
    mocks.archive.mockReturnValueOnce(request.promise);
    const owner = setup();
    const active = owner.execute("archive", { file_id: 42 });
    if (active.status !== "dispatched") throw new Error("Not dispatched");
    owner.unmount();
    const reopened = setup();
    expect(reopened.result.current.isPending("archive", 42)).toBe(true);
    expect(reopened.execute("trash", { file_id: 42 })).toMatchObject({
      status: "unavailable",
      reason: "pending",
    });
    expect(mocks.trash).not.toHaveBeenCalled();
    await act(async () => {
      if (outcome === "success") request.resolve();
      else request.reject(new Error("Archive failed"));
      expect((await active.completion).status).toBe(
        outcome === "success" ? "succeeded" : "failed",
      );
    });
    await waitFor(() =>
      expect(reopened.result.current.isPending("archive", 42)).toBe(false),
    );
    const retry = reopened.execute("unarchive", { file_id: 42 });
    if (retry.status !== "dispatched")
      throw new Error("Pending lock was not released");
    await act(async () => {
      expect(await retry.completion).toEqual({ status: "succeeded" });
    });
  },
);

test("pending numeric-ID batch mutations block their members, not unrelated files", async () => {
  const request = pendingRequest();
  mocks.archive.mockReturnValueOnce(request.promise);
  const raw = renderHook(useArchiveFilesMutation, { wrapper: Wrapper });
  const controller = setup();
  let completion: Promise<void> | undefined;
  act(() => {
    completion = raw.result.current.mutateAsync({ file_ids: [42, 43] });
  });
  for (const fileId of [42, 43]) {
    expect(
      controller.result.current.getAvailability("trash", { file_id: fileId }),
    ).toMatchObject({ status: "unavailable", reason: "pending" });
  }
  expect(
    controller.result.current.getAvailability("trash", { file_id: 44 }),
  ).toEqual({ status: "ready" });
  await waitFor(() =>
    expect(controller.result.current.isPending("archive", 43)).toBe(true),
  );
  if (!completion) throw new Error("Missing batch completion");
  const settled = completion;
  await act(async () => {
    request.resolve();
    await settled;
  });
});

test("management pending state does not block ratings for the same file", async () => {
  const request = pendingRequest();
  mocks.archive.mockReturnValueOnce(request.promise);
  const management = setup();
  const ratings = renderHook(
    () => useFileRatingOperations(getCachedSingleFileMetadata),
    { wrapper: Wrapper },
  );
  const active = management.execute("archive", { file_id: 42 });
  let rating: ReturnType<typeof ratings.result.current.execute> | undefined;
  act(() => {
    rating = ratings.result.current.execute(
      { type: "set", serviceKey: "favorite", value: true },
      42,
    );
  });
  if (active.status !== "dispatched" || rating?.status !== "dispatched") {
    throw new Error("Independent operation families should dispatch");
  }
  const completions = [active.completion, rating.completion];
  await act(async () => {
    request.resolve();
    await Promise.all(completions);
  });
  expect(mocks.rate).toHaveBeenCalledWith({
    file_id: 42,
    rating_service_key: "favorite",
    rating: true,
  });
});

test("the pending guard belongs to a query client, not a process-wide lock", async () => {
  const request = pendingRequest();
  mocks.archive.mockReturnValueOnce(request.promise);
  const first = setup();
  const otherClient = new QueryClient();
  const second = renderHook(useFileManagementOperations, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={otherClient}>{children}</QueryClientProvider>
    ),
  });
  try {
    const a = first.execute("archive", { file_id: 42 });
    const b = second.result.current.execute("archive", { file_id: 42 });
    if (a.status !== "dispatched" || b.status !== "dispatched")
      throw new Error("Not dispatched");
    const completions = [a.completion, b.completion];
    await act(async () => {
      request.resolve();
      await Promise.all(completions);
    });
    expect(mocks.archive).toHaveBeenCalledTimes(2);
  } finally {
    request.resolve();
    second.unmount();
    otherClient.clear();
  }
});

test("execution rechecks permission instead of trusting an enabled button", () => {
  const { result, rerender } = setup();
  expect(result.current.getAvailability("trash", { file_id: 42 })).toEqual({
    status: "ready",
  });
  mocks.canManage = false;
  rerender();
  expect(result.current.execute("trash", { file_id: 42 })).toMatchObject({
    status: "unavailable",
    reason: "missing-permission",
  });
  expect(mocks.trash).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledWith(
    "No permission to archive or trash files.",
  );
});

test("reports rejection, releases pending state, and permits retry", async () => {
  const error = new Error("Hydrus rejected the operation");
  mocks.archive.mockRejectedValueOnce(error);
  const { result, execute } = setup();
  const execution = execute("archive", { file_id: 42, is_inbox: true });
  if (execution.status !== "dispatched") throw new Error("Not dispatched");
  await act(async () => {
    expect(await execution.completion).toEqual({ status: "failed", error });
  });
  expect(mocks.error).toHaveBeenCalledWith("Could not archive file", {
    description: error.message,
  });
  expect(result.current.isPending("archive", 42)).toBe(false);
  const retry = execute("archive", { file_id: 42, is_inbox: true });
  if (retry.status !== "dispatched") throw new Error("Retry not dispatched");
  await act(async () => {
    expect(await retry.completion).toEqual({ status: "succeeded" });
  });
});

test("trash preserves source-scoped hiding after success", async () => {
  const source = { type: "searchPage", entryKey: "source" } as const;
  const sourceKey = ["searchFiles", "searchPage", "source"];
  const otherKey = ["searchFiles", "searchPage", "other"];
  queryClient.setQueryData(sourceKey, { file_ids: [42, 43] });
  queryClient.setQueryData(otherKey, { file_ids: [42, 43] });
  const { result } = setup();
  let execution: FileManagementExecution | undefined;
  act(() => {
    execution = result.current.execute("trash", { file_id: 42 }, source);
  });
  if (execution?.status !== "dispatched") throw new Error("Not dispatched");
  const completion = execution.completion;
  await act(async () => {
    await completion;
  });
  expect(mocks.trash).toHaveBeenCalledWith({ file_id: 42 });
  expect(queryClient.getQueryData(sourceKey)).toMatchObject({
    file_ids: [42, 43],
    hyaway: { hiddenFileIds: [42] },
  });
  expect(queryClient.getQueryData(otherKey)).toEqual({ file_ids: [42, 43] });
});
