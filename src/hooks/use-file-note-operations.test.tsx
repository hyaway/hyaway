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
import { useFileNoteOperations } from "./use-file-note-operations";
import type { ReactNode } from "react";
import type {
  FileNoteExecution,
  FileNoteOperation,
  FileNoteTarget,
} from "@/lib/file-note-operations";
import type {
  DeleteNotesOptions,
  SetNotesOptions,
} from "@/integrations/hydrus-api/api-client";
import type { SetNotesResponse } from "@/integrations/hydrus-api/models";
import {
  getCachedInfiniteFileMetadata,
  getCachedSingleFileMetadata,
  getInfiniteFileMetadataQueryKey,
} from "@/integrations/hydrus-api/queries/file-metadata-cache";

const mocks = vi.hoisted(() => ({
  save: vi.fn<(options: SetNotesOptions) => Promise<SetNotesResponse>>(),
  remove: vi.fn<(options: DeleteNotesOptions) => Promise<void>>(),
  canEdit: true,
  fetched: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  setNotes: mocks.save,
  deleteNotes: mocks.remove,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canEdit,
    isFetched: mocks.fetched,
  }),
}));

const save: FileNoteOperation = {
  type: "save",
  previousName: "original",
  name: "original",
  content: "updated",
};
let client: QueryClient;
function metadata(file_id = 42): FileNoteTarget {
  return { file_id, notes: { original: "before", other: "keep" } };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canEdit = true;
  mocks.fetched = true;
  mocks.save.mockImplementation((options) =>
    Promise.resolve({ version: 96, hydrus_version: 692, notes: options.notes }),
  );
  mocks.remove.mockResolvedValue(undefined);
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
  return renderHook(() => useFileNoteOperations(getCachedSingleFileMetadata), {
    wrapper: Wrapper,
  });
}
function completion(result: FileNoteExecution) {
  if (result.status !== "dispatched")
    throw new Error(`Not dispatched: ${result.status}`);
  return result.completion;
}
async function dispatch(execute: () => FileNoteExecution) {
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = execute();
  });
  if (!execution) throw new Error("Missing execution");
  const settled = completion(execution);
  await act(async () => {
    expect(await settled).toEqual({ status: "succeeded" });
  });
}
function deferred<T>() {
  let resolve: ((value: T) => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<T>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return {
    promise,
    resolve(value: T) {
      if (!resolve) throw new Error("Missing resolver");
      resolve(value);
    },
    reject(error: Error) {
      if (!reject) throw new Error("Missing rejection handler");
      reject(error);
    },
  };
}

test("save and delete send explicit payloads, update cached notes and preserve unrelated names", async () => {
  const { result } = setup();
  await dispatch(() => result.current.execute(save, 42));
  expect(mocks.save).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    notes: { original: "updated" },
    merge_cleverly: false,
  });
  expect(
    client.getQueryData<FileNoteTarget>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({ original: "updated", other: "keep" });
  expect(result.current.execute(save, 42)).toEqual({ status: "unchanged" });
  await dispatch(() =>
    result.current.execute({ type: "delete", name: "original" }, 42),
  );
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    note_names: ["original"],
  });
  expect(
    client.getQueryData<FileNoteTarget>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({ other: "keep" });
});

test("rename saves the destination before deleting the original", async () => {
  const request = deferred<SetNotesResponse>();
  mocks.save.mockReturnValueOnce(request.promise);
  const { result } = setup();
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = result.current.execute({ ...save, name: "renamed" }, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  expect(mocks.remove).not.toHaveBeenCalled();
  await act(async () => {
    request.resolve({
      version: 96,
      hydrus_version: 692,
      notes: { renamed: "updated" },
    });
    await settled;
  });
  expect(mocks.remove).toHaveBeenCalledExactlyOnceWith({
    file_id: 42,
    note_names: ["original"],
  });
  expect(
    client.getQueryData<FileNoteTarget>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({ renamed: "updated", other: "keep" });
});

test("rename's second-step failure retains both names and reports partial success explicitly", async () => {
  const error = new Error("Deletion rejected");
  mocks.remove.mockRejectedValueOnce(error);
  const { result } = setup();
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = result.current.execute({ ...save, name: "renamed" }, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await act(async () => {
    const outcome = await settled;
    expect(outcome.status).toBe("failed");
    if (outcome.status !== "failed") throw new Error("Expected failure");
    expect(outcome.error).toBeInstanceOf(Error);
    expect(String(outcome.error)).toContain(
      'Saved note "renamed", but could not delete the old note "original": Deletion rejected',
    );
  });
  expect(
    client.getQueryData<FileNoteTarget>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({
    original: "before",
    renamed: "updated",
    other: "keep",
  });
  expect(
    result.current.getAvailability({ ...save, name: "renamed" }, 42),
  ).toMatchObject({ status: "unavailable", reason: "name-conflict" });
});

test.each(["save", "delete"] as const)(
  "failed %s leaves prior cache values intact and releases the pending guard",
  async (kind) => {
    const error = new Error("Request rejected");
    const operation: FileNoteOperation =
      kind === "save"
        ? { ...save, name: "renamed" }
        : { type: "delete", name: "original" };
    if (kind === "save") mocks.save.mockRejectedValueOnce(error);
    else mocks.remove.mockRejectedValueOnce(error);
    const { result } = setup();
    let execution: FileNoteExecution | undefined;
    act(() => {
      execution = result.current.execute(operation, 42);
    });
    if (!execution) throw new Error("Missing result");
    const settled = completion(execution);
    await act(async () => {
      expect(await settled).toEqual({ status: "failed", error });
    });
    expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual(
      metadata(),
    );
    if (kind === "save") expect(mocks.remove).not.toHaveBeenCalled();
    await dispatch(() => result.current.execute(operation, 42));
  },
);

test("pending rename locks its source and destination across executors, but not other notes/files", async () => {
  const request = deferred<SetNotesResponse>();
  mocks.save.mockReturnValueOnce(request.promise);
  const first = setup();
  const second = setup();
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = first.result.current.execute({ ...save, name: "renamed" }, 42);
    for (const name of ["original", "renamed"]) {
      expect(
        second.result.current.execute({ type: "delete", name }, 42),
      ).toMatchObject({ status: "unavailable", reason: "pending" });
      expect(
        second.result.current.execute(
          { ...save, name, previousName: name },
          42,
        ),
      ).toMatchObject({ status: "unavailable", reason: "pending" });
    }
    expect(
      second.result.current.getAvailability(
        { type: "delete", name: "other" },
        42,
      ),
    ).toMatchObject({ status: "ready" });
    expect(second.result.current.getAvailability(save, 43)).toMatchObject({
      status: "ready",
    });
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await waitFor(() =>
    expect(
      second.result.current.isPending({ type: "delete", name: "renamed" }, 42),
    ).toBe(true),
  );
  await act(async () => {
    request.resolve({
      version: 96,
      hydrus_version: 692,
      notes: { renamed: "updated" },
    });
    await settled;
  });
  await waitFor(() =>
    expect(second.result.current.isPending(save, 42)).toBe(false),
  );
});

test("a rename cannot claim a destination currently being saved or deleted", async () => {
  const request = deferred<void>();
  mocks.remove.mockReturnValueOnce(request.promise);
  const { result } = setup();
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = result.current.execute({ type: "delete", name: "other" }, 42);
    expect(
      result.current.execute({ ...save, name: "other" }, 42),
    ).toMatchObject({ status: "unavailable", reason: "pending" });
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await act(async () => {
    request.resolve(undefined);
    await settled;
  });
});

test("retained execution checks live name collisions and detects no-op saves from current data", () => {
  const { result } = setup();
  const { execute } = result.current;
  client.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    notes: { original: "updated", new: "existing" },
  });
  expect(execute(save, 42)).toEqual({ status: "unchanged" });
  expect(
    execute({ type: "save", name: "new", content: "overwrite" }, 42),
  ).toMatchObject({ status: "unavailable", reason: "name-conflict" });
  expect(mocks.save).not.toHaveBeenCalled();
});

test.each(["batch", "infinite"] as const)(
  "reads and updates the owning %s cache without another view",
  async (source) => {
    client.clear();
    const key =
      source === "batch"
        ? ["getFilesMetadata", [42], false]
        : getInfiniteFileMetadataQueryKey([42]);
    client.setQueryData(
      key,
      source === "batch"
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
        useFileNoteOperations((queryClient, fileId) =>
          source === "batch"
            ? queryClient
                .getQueryData<{ metadata: Array<FileNoteTarget> }>(key)
                ?.metadata.find((item) => item.file_id === fileId)
            : getCachedInfiniteFileMetadata(queryClient, fileId, key),
        ),
      { wrapper: Wrapper },
    );
    await dispatch(() => result.current.execute(save, 42));
    expect(result.current.execute(save, 42)).toEqual({ status: "unchanged" });
    expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
    unsubscribe?.();
  },
);

test("missing selected metadata refuses Add/Rename without borrowing from another source", () => {
  client.removeQueries({ queryKey: ["getSingleFileMetadata", 42] });
  client.setQueryData(getInfiniteFileMetadataQueryKey([42]), {
    pages: [{ metadata: [metadata()] }],
    pageParams: [0],
  });
  const { result } = setup();
  expect(
    result.current.execute({ type: "save", name: "new", content: "text" }, 42),
  ).toMatchObject({ status: "unavailable", reason: "metadata-required" });
  expect(result.current.execute({ ...save, name: "new" }, 42)).toMatchObject({
    status: "unavailable",
    reason: "metadata-required",
  });
  expect(mocks.save).not.toHaveBeenCalled();
});

test("permission changes are checked at execution time", () => {
  const { result, rerender } = setup();
  mocks.canEdit = false;
  rerender();
  expect(result.current.execute(save, 42)).toMatchObject({
    status: "unavailable",
    reason: "missing-permission",
  });
  expect(mocks.save).not.toHaveBeenCalled();
});

test("pending requests survive executor unmount and complete for a reopened surface", async () => {
  const request = deferred<SetNotesResponse>();
  mocks.save.mockReturnValueOnce(request.promise);
  const owner = setup();
  let execution: FileNoteExecution | undefined;
  act(() => {
    execution = owner.result.current.execute(save, 42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  owner.unmount();
  const reopened = setup();
  expect(reopened.result.current.getAvailability(save, 42)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  await act(async () => {
    request.resolve({
      version: 96,
      hydrus_version: 692,
      notes: { original: "updated" },
    });
    await settled;
  });
  expect(reopened.result.current.getAvailability(save, 42)).toEqual({
    status: "unchanged",
  });
});

test("raw multi-note deletion participates in per-name pending checks", async () => {
  const request = deferred<void>();
  const { result } = setup();
  let promise: Promise<void> | undefined;
  act(() => {
    promise = client
      .getMutationCache()
      .build(client, {
        mutationKey: ["deleteFileNotes"],
        mutationFn: () => request.promise,
      })
      .execute({ file_id: 42, note_names: ["original", "other"] });
  });
  expect(result.current.getAvailability(save, 42)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  expect(
    result.current.getAvailability(
      { type: "save", name: "new", content: "text" },
      42,
    ),
  ).toMatchObject({ status: "ready" });
  if (!promise) throw new Error("Missing request");
  const settled = promise;
  await act(async () => {
    request.resolve(undefined);
    await settled;
  });
});

test("pending requests are isolated to the query client", async () => {
  const request = deferred<SetNotesResponse>();
  mocks.save.mockReturnValueOnce(request.promise);
  const first = setup();
  const otherClient = new QueryClient();
  otherClient.setQueryData(["getSingleFileMetadata", 42], metadata());
  const second = renderHook(
    () => useFileNoteOperations(getCachedSingleFileMetadata),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={otherClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  try {
    let active: FileNoteExecution | undefined;
    let other: FileNoteExecution | undefined;
    act(() => {
      active = first.result.current.execute(save, 42);
      other = second.result.current.execute(save, 42);
    });
    if (!active || !other) throw new Error("Missing requests");
    const promises = [completion(active), completion(other)];
    await act(async () => {
      request.resolve({
        version: 96,
        hydrus_version: 692,
        notes: { original: "updated" },
      });
      await Promise.all(promises);
    });
    expect(mocks.save).toHaveBeenCalledTimes(2);
  } finally {
    request.resolve({
      version: 96,
      hydrus_version: 692,
      notes: { original: "updated" },
    });
    second.unmount();
    otherClient.clear();
  }
});

test("a reader returning the wrong file throws", () => {
  const { result } = renderHook(
    () => useFileNoteOperations(() => metadata(43)),
    { wrapper: Wrapper },
  );
  expect(() => result.current.execute(save, 42)).toThrow(
    "Note metadata reader returned a different file.",
  );
});
