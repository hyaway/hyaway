// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileManagementOperations } from "./use-file-management-operations";
import type { ReactNode } from "react";
import type { FileManagementExecution } from "./use-file-management-operations";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "@/lib/file-management-operations";

const mocks = vi.hoisted(() => ({
  archive: vi.fn<() => Promise<void>>(),
  unarchive: vi.fn<() => Promise<void>>(),
  trash: vi.fn<() => Promise<void>>(),
  untrash: vi.fn<() => Promise<void>>(),
  error: vi.fn(),
  canManage: true,
  permissionsFetched: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  unarchiveFiles: mocks.unarchive,
  deleteFiles: mocks.trash,
  undeleteFiles: mocks.untrash,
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

let queryClient: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  for (const mutation of [
    mocks.archive,
    mocks.unarchive,
    mocks.trash,
    mocks.untrash,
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

function setup() {
  const hook = renderHook(useFileManagementOperations, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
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
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return {
    promise,
    resolve: () => {
      if (!resolve) throw new Error("Missing request resolver");
      resolve();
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
  expect(result.current.isPending("archive", 42)).toBe(true);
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
  expect(result.current.isPending("archive", 42)).toBe(false);
  expect(result.current.getAvailability("unarchive", { file_id: 42 })).toEqual({
    status: "ready",
  });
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
