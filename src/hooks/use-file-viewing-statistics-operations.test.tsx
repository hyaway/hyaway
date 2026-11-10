// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileViewingStatisticsOperations } from "./use-file-viewing-statistics-operations";
import { useFileManagementOperations } from "./use-file-management-operations";
import type { ReactNode } from "react";
import type { FileViewingStatisticsExecution } from "./use-file-viewing-statistics-operations";
import type { FileViewingStatisticsTarget } from "@/lib/file-viewing-statistics-operations";
import type { SetFileViewtimeOptions } from "@/integrations/hydrus-api/api-client";
import {
  getCachedInfiniteFileMetadata,
  getCachedSingleFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { CanvasType, Permission } from "@/integrations/hydrus-api/models";
import { useClearFileViewsMutation } from "@/integrations/hydrus-api/queries/manage-files";

const mocks = vi.hoisted(() => ({
  setStatistics: vi.fn<(options: SetFileViewtimeOptions) => Promise<void>>(),
  archive: vi.fn<() => Promise<void>>(),
  error: vi.fn(),
  canEditTimes: true,
  permissionsFetched: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  setFileViewtime: mocks.setStatistics,
  archiveFiles: mocks.archive,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: (permission: Permission) =>
      permission !== Permission.EDIT_FILE_TIMES || mocks.canEditTimes,
    isFetched: mocks.permissionsFetched,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

let client: QueryClient;
function metadata(
  fileId = 42,
  views = 5,
  viewtime = 12.5,
): FileViewingStatisticsTarget {
  return {
    file_id: fileId,
    file_viewing_statistics: [
      {
        canvas_type: CanvasType.MEDIA_VIEWER,
        canvas_type_pretty: "Media viewer",
        views: 50,
        viewtime: 100,
        last_viewed_timestamp: 300,
      },
      {
        canvas_type: CanvasType.CLIENT_API,
        canvas_type_pretty: "Client API",
        views,
        viewtime,
        last_viewed_timestamp: 123,
      },
    ],
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canEditTimes = true;
  mocks.permissionsFetched = true;
  mocks.setStatistics.mockResolvedValue(undefined);
  mocks.archive.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(["getSingleFileMetadata", 42], metadata());
  client.setQueryData(["getSingleFileMetadata", 43], metadata(43));
});
afterEach(() => {
  cleanup();
  client.clear();
});
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function setup() {
  return renderHook(
    () => useFileViewingStatisticsOperations(getCachedSingleFileMetadata),
    { wrapper: Wrapper },
  );
}
function deferred() {
  let resolve: (() => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<void>((complete, fail) => {
    resolve = complete;
    reject = fail;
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
function dispatched(result: FileViewingStatisticsExecution) {
  if (result.status !== "dispatched")
    throw new Error(`Expected dispatch, received ${result.status}`);
  return result.completion;
}

test.each(["clearViews", "clearViewtime"] as const)(
  "%s sends the exact clear request and preserves other canvas/timestamp data",
  async (operation) => {
    const { result } = setup();
    let execution: FileViewingStatisticsExecution | undefined;
    act(() => {
      execution = result.current.execute(operation, 42);
    });
    if (!execution) throw new Error("Missing result");
    const completion = dispatched(execution);
    await act(async () => {
      expect(await completion).toEqual({ status: "succeeded" });
    });
    const views = operation === "clearViews" ? 0 : 5;
    const viewtime = operation === "clearViewtime" ? 0 : 12.5;
    expect(mocks.setStatistics).toHaveBeenCalledExactlyOnceWith({
      file_id: 42,
      canvas_type: CanvasType.CLIENT_API,
      views,
      viewtime,
    });
    expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual(
      metadata(42, views, viewtime),
    );
    expect(result.current.getAvailability(operation, 42)).toEqual({
      status: "unchanged",
    });
    expect(result.current.execute(operation, 42)).toEqual({
      status: "unchanged",
    });
    expect(mocks.setStatistics).toHaveBeenCalledOnce();
    expect(mocks.error).not.toHaveBeenCalled();
  },
);

test.each(["single", "batch", "infinite"] as const)(
  "retained clears read current %s values and sequential clears do not restore each other",
  async (source) => {
    client.clear();
    const key =
      source === "single"
        ? ["getSingleFileMetadata", 42]
        : source === "batch"
          ? ["getFilesMetadata", [42, 43], false]
          : getInfiniteFileMetadataQueryKey([42, 43]);
    const write = (views: number, viewtime: number) =>
      client.setQueryData(
        key,
        source === "single"
          ? metadata(42, views, viewtime)
          : source === "batch"
            ? { metadata: [metadata(42, views, viewtime)] }
            : {
                pages: [
                  { metadata: [] },
                  { metadata: [metadata(42, views, viewtime)] },
                ],
                pageParams: [0, 1],
              },
      );
    write(5, 12.5);
    const { result } = renderHook(
      () =>
        useFileViewingStatisticsOperations((queryClient, fileId) => {
          switch (source) {
            case "single":
              return getCachedSingleFileMetadata(queryClient, fileId);
            case "batch":
              return queryClient
                .getQueryData<{ metadata: Array<FileViewingStatisticsTarget> }>(
                  key,
                )
                ?.metadata.find((item) => item.file_id === fileId);
            case "infinite":
              return getCachedInfiniteFileMetadata(queryClient, fileId, key);
          }
        }),
      { wrapper: Wrapper },
    );
    const { execute } = result.current;
    write(8, 24.75);
    let execution: FileViewingStatisticsExecution | undefined;
    act(() => {
      execution = execute("clearViews", 42);
    });
    if (!execution) throw new Error("Missing result");
    const completion = dispatched(execution);
    await act(async () => {
      await completion;
    });
    expect(mocks.setStatistics).toHaveBeenLastCalledWith({
      file_id: 42,
      canvas_type: CanvasType.CLIENT_API,
      views: 0,
      viewtime: 24.75,
    });
    act(() => {
      execution = execute("clearViewtime", 42);
    });
    await act(async () => {
      if (!execution) throw new Error("Missing result");
      await dispatched(execution);
    });
    expect(mocks.setStatistics).toHaveBeenLastCalledWith({
      file_id: 42,
      canvas_type: CanvasType.CLIENT_API,
      views: 0,
      viewtime: 0,
    });
    if (source !== "single")
      expect(
        client.getQueryState(["getSingleFileMetadata", 42]),
      ).toBeUndefined();
  },
);

test.each(["clearViews", "clearViewtime"] as const)(
  "pending %s blocks both clears across executors before re-render, not another file or Archive",
  async (operation) => {
    const request = deferred();
    mocks.setStatistics.mockReturnValueOnce(request.promise);
    const first = setup();
    const second = setup();
    const management = renderHook(
      () => useFileManagementOperations(getCachedSingleFileMetadata),
      { wrapper: Wrapper },
    );
    let active: FileViewingStatisticsExecution | undefined;
    let other: FileViewingStatisticsExecution | undefined;
    let archive:
      ReturnType<typeof management.result.current.execute> | undefined;
    act(() => {
      active = first.result.current.execute(operation, 42);
      for (const blocked of ["clearViews", "clearViewtime"] as const) {
        expect(second.result.current.execute(blocked, 42)).toMatchObject({
          status: "unavailable",
          reason: "pending",
        });
      }
      other = second.result.current.execute("clearViews", 43);
      archive = management.result.current.execute("archive", 42);
    });
    await waitFor(() =>
      expect(second.result.current.isPending(operation, 42)).toBe(true),
    );
    if (!active || !other || archive?.status !== "dispatched")
      throw new Error("Missing independent dispatches");
    const completions = [
      dispatched(active),
      dispatched(other),
      archive.completion,
    ];
    await act(async () => {
      request.resolve();
      await Promise.all(completions);
    });
    expect(mocks.setStatistics).toHaveBeenCalledTimes(2);
    expect(mocks.archive).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(second.result.current.isPending(operation, 42)).toBe(false),
    );
  },
);

test.each(["success", "failure"] as const)(
  "pending ownership and feedback survive unmount and release after %s",
  async (outcome) => {
    const request = deferred();
    mocks.setStatistics.mockReturnValueOnce(request.promise);
    const owner = setup();
    let execution: FileViewingStatisticsExecution | undefined;
    act(() => {
      execution = owner.result.current.execute("clearViews", 42);
    });
    if (!execution) throw new Error("Missing result");
    const completion = dispatched(execution);
    owner.unmount();
    const reopened = setup();
    expect(
      reopened.result.current.getAvailability("clearViewtime", 42),
    ).toMatchObject({ status: "unavailable", reason: "pending" });
    const error = new Error("Hydrus rejected the clear");
    await act(async () => {
      if (outcome === "success") request.resolve();
      else request.reject(error);
      expect((await completion).status).toBe(
        outcome === "success" ? "succeeded" : "failed",
      );
    });
    await waitFor(() =>
      expect(reopened.result.current.isPending("clearViews", 42)).toBe(false),
    );
    if (outcome === "failure") {
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
        "Could not clear file views",
        { description: error.message },
      );
      act(() => {
        execution = reopened.result.current.execute("clearViews", 42);
      });
      await act(async () => {
        if (!execution) throw new Error("Missing result");
        await dispatched(execution);
      });
      expect(mocks.setStatistics).toHaveBeenCalledTimes(2);
    }
  },
);

test("raw clear mutations participate in the same guard", async () => {
  const request = deferred();
  mocks.setStatistics.mockReturnValueOnce(request.promise);
  const raw = renderHook(useClearFileViewsMutation, { wrapper: Wrapper });
  const controller = setup();
  let completion: Promise<void> | undefined;
  act(() => {
    completion = raw.result.current.mutateAsync({
      fileId: 42,
      currentViewtime: 12.5,
    });
  });
  expect(
    controller.result.current.getAvailability("clearViewtime", 42),
  ).toMatchObject({ status: "unavailable", reason: "pending" });
  if (!completion) throw new Error("Missing completion");
  const settled = completion;
  await act(async () => {
    request.resolve();
    await settled;
  });
});

test("permission changes are checked at execution and refused with feedback", () => {
  const { result, rerender } = setup();
  mocks.canEditTimes = false;
  rerender();
  expect(result.current.execute("clearViews", 42)).toMatchObject({
    status: "unavailable",
    reason: "missing-permission",
  });
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "No permission to edit file viewing statistics.",
  );
  expect(mocks.setStatistics).not.toHaveBeenCalled();
});

test("missing selected-source metadata is not borrowed from another view or replaced with zeros", () => {
  const otherKey = getInfiniteFileMetadataQueryKey([42, 43]);
  client.setQueryData(otherKey, {
    pages: [{ metadata: [metadata()] }],
    pageParams: [0],
  });
  client.removeQueries({ queryKey: ["getSingleFileMetadata", 42] });
  const { result } = setup();
  expect(result.current.execute("clearViews", 42)).toMatchObject({
    status: "unavailable",
    reason: "metadata-required",
  });
  expect(mocks.setStatistics).not.toHaveBeenCalled();
});

test("a reader returning another file fails explicitly", () => {
  const { result } = renderHook(
    () => useFileViewingStatisticsOperations(() => metadata(43)),
    { wrapper: Wrapper },
  );
  expect(() => result.current.execute("clearViews", 42)).toThrow(
    "Viewing-statistics metadata reader returned a different file.",
  );
  expect(mocks.setStatistics).not.toHaveBeenCalled();
});

test("permission loading and known-empty statistics do not dispatch a request", () => {
  mocks.permissionsFetched = false;
  const { result, rerender } = setup();
  expect(result.current.execute("clearViews", 42)).toMatchObject({
    status: "unavailable",
    reason: "permissions-loading",
  });
  mocks.permissionsFetched = true;
  rerender();
  client.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    file_viewing_statistics: [],
  });
  expect(result.current.execute("clearViews", 42)).toEqual({
    status: "unchanged",
  });
  expect(mocks.setStatistics).not.toHaveBeenCalled();
});

test("a pending clear in another query client does not lock this client's actions", async () => {
  const request = deferred();
  mocks.setStatistics.mockReturnValueOnce(request.promise);
  const first = setup();
  const otherClient = new QueryClient();
  otherClient.setQueryData(["getSingleFileMetadata", 42], metadata());
  const second = renderHook(
    () => useFileViewingStatisticsOperations(getCachedSingleFileMetadata),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={otherClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  try {
    let active: FileViewingStatisticsExecution | undefined;
    let independent: FileViewingStatisticsExecution | undefined;
    act(() => {
      active = first.result.current.execute("clearViews", 42);
      independent = second.result.current.execute("clearViews", 42);
    });
    if (!active || !independent) throw new Error("Missing dispatches");
    const completions = [dispatched(active), dispatched(independent)];
    await act(async () => {
      request.resolve();
      await Promise.all(completions);
    });
    expect(mocks.setStatistics).toHaveBeenCalledTimes(2);
  } finally {
    request.resolve();
    second.unmount();
    otherClient.clear();
  }
});
