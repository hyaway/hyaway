// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileScratchpadOperation } from "./use-file-scratchpad-operation";
import type { ReactNode } from "react";
import type { ScratchpadExecution } from "./use-file-scratchpad-operation";
import type { FileIdentifiers } from "@/integrations/hydrus-api/api-client";
import { MIN_CREATE_PAGE_CLIENT_API_VERSION } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  add: vi.fn<(options: FileIdentifiers) => Promise<string>>(),
  error: vi.fn(),
  canManage: true,
  fetched: true,
  version: 999,
  apiLoading: false,
  apiFailed: false,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canManage,
    isFetched: mocks.fetched,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useApiVersionQuery: () => ({
    data: mocks.apiLoading ? undefined : { version: mocks.version },
    isError: mocks.apiFailed,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-pages", async () => {
  const { useMutation } = await import("@tanstack/react-query");
  return {
    useAddFilesToScratchpadMutation: () =>
      useMutation({
        mutationKey: ["addFilesToScratchpad"],
        mutationFn: (options: FileIdentifiers) => mocks.add(options),
      }),
  };
});
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canManage = true;
  mocks.fetched = true;
  mocks.version = 999;
  mocks.apiLoading = false;
  mocks.apiFailed = false;
  mocks.add.mockResolvedValue("scratchpad-key");
  client = new QueryClient();
});
afterEach(() => {
  cleanup();
  client.clear();
});
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
function setup() {
  return renderHook(useFileScratchpadOperation, { wrapper: Wrapper });
}
function completion(result: ScratchpadExecution) {
  if (result.status !== "dispatched") throw new Error("Expected dispatch");
  return result.completion;
}
function deferred() {
  let resolve: ((key: string) => void) | undefined;
  let reject: ((error: Error) => void) | undefined;
  const promise = new Promise<string>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  return {
    promise,
    resolve() {
      if (!resolve) throw new Error("Missing resolver");
      resolve("scratchpad-key");
    },
    reject(error: Error) {
      if (!reject) throw new Error("Missing rejection handler");
      reject(error);
    },
  };
}

test("returns the destination page key without needing file metadata", async () => {
  const { result } = setup();
  let execution: ScratchpadExecution | undefined;
  act(() => {
    execution = result.current.execute(42);
  });
  if (!execution) throw new Error("Missing result");
  const settled = completion(execution);
  await act(async () => {
    expect(await settled).toEqual({
      status: "succeeded",
      pageKey: "scratchpad-key",
    });
  });
  expect(mocks.add).toHaveBeenCalledExactlyOnceWith({ file_id: 42 });
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});

test("guards duplicate events across executors before re-render without blocking another file", async () => {
  const request = deferred();
  mocks.add.mockReturnValueOnce(request.promise);
  const first = setup();
  const second = setup();
  let active: ScratchpadExecution | undefined;
  let other: ScratchpadExecution | undefined;
  act(() => {
    active = first.result.current.execute(42);
    expect(second.result.current.execute(42)).toMatchObject({
      status: "unavailable",
      reason: "pending",
    });
    other = second.result.current.execute(43);
  });
  if (!active || !other) throw new Error("Missing results");
  const promises = [completion(active), completion(other)];
  await waitFor(() => expect(second.result.current.isPending(42)).toBe(true));
  await act(async () => {
    request.resolve();
    await Promise.all(promises);
  });
  expect(mocks.add).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(second.result.current.isPending(42)).toBe(false));
});

test.each(["success", "failure"] as const)(
  "pending ownership survives unmount and releases after %s",
  async (outcome) => {
    const request = deferred();
    mocks.add.mockReturnValueOnce(request.promise);
    const owner = setup();
    let active: ScratchpadExecution | undefined;
    act(() => {
      active = owner.result.current.execute(42);
    });
    if (!active) throw new Error("Missing result");
    const settled = completion(active);
    owner.unmount();
    const reopened = setup();
    expect(reopened.result.current.isPending(42)).toBe(true);
    expect(reopened.result.current.getAvailability(42)).toMatchObject({
      status: "unavailable",
      reason: "pending",
    });
    const error = new Error("Scratchpad failed");
    await act(async () => {
      if (outcome === "success") request.resolve();
      else request.reject(error);
      expect((await settled).status).toBe(
        outcome === "success" ? "succeeded" : "failed",
      );
    });
    await waitFor(() =>
      expect(reopened.result.current.isPending(42)).toBe(false),
    );
    if (outcome === "failure") {
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
        "Could not add file to scratchpad",
        { description: error.message },
      );
      let retry: ScratchpadExecution | undefined;
      act(() => {
        retry = reopened.result.current.execute(42);
      });
      if (!retry) throw new Error("Missing result");
      const retried = completion(retry);
      await act(async () => {
        expect((await retried).status).toBe("succeeded");
      });
    }
  },
);

test("numeric batch requests block their members, not unrelated files", async () => {
  const request = deferred();
  const { result } = setup();
  let promise: Promise<string> | undefined;
  act(() => {
    promise = client
      .getMutationCache()
      .build(client, {
        mutationKey: ["addFilesToScratchpad"],
        mutationFn: () => request.promise,
      })
      .execute({ file_ids: [42, 43] });
  });
  expect(result.current.getAvailability(42)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  expect(result.current.getAvailability(43)).toMatchObject({
    status: "unavailable",
    reason: "pending",
  });
  expect(result.current.getAvailability(44)).toEqual({ status: "ready" });
  if (!promise) throw new Error("Missing batch completion");
  const settled = promise;
  await act(async () => {
    request.resolve();
    await settled;
  });
});

test("unknown API version is unavailable and a failed version query is reported explicitly", () => {
  mocks.apiLoading = true;
  const { result, rerender } = setup();
  expect(result.current.execute(42)).toMatchObject({
    status: "unavailable",
    reason: "api-version-loading",
  });
  mocks.apiFailed = true;
  rerender();
  expect(result.current.execute(42)).toMatchObject({
    status: "unavailable",
    reason: "api-version-failed",
  });
  expect(mocks.add).not.toHaveBeenCalled();
});

test("execution rechecks capabilities rather than trusting an enabled action", () => {
  const { result, rerender } = setup();
  expect(result.current.getAvailability(42)).toEqual({ status: "ready" });
  mocks.canManage = false;
  rerender();
  expect(result.current.execute(42)).toMatchObject({
    status: "unavailable",
    reason: "missing-permission",
  });
  mocks.canManage = true;
  mocks.version = MIN_CREATE_PAGE_CLIENT_API_VERSION - 1;
  rerender();
  expect(result.current.execute(42)).toMatchObject({
    status: "unavailable",
    reason: "unsupported-api",
  });
  expect(mocks.add).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledTimes(2);
});

test("pending requests are isolated to the query client", async () => {
  const request = deferred();
  mocks.add.mockReturnValueOnce(request.promise);
  const first = setup();
  const otherClient = new QueryClient();
  const second = renderHook(useFileScratchpadOperation, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={otherClient}>{children}</QueryClientProvider>
    ),
  });
  try {
    let active: ScratchpadExecution | undefined;
    let other: ScratchpadExecution | undefined;
    act(() => {
      active = first.result.current.execute(42);
      other = second.result.current.execute(42);
    });
    if (!active || !other) throw new Error("Missing results");
    const promises = [completion(active), completion(other)];
    await act(async () => {
      request.resolve();
      await Promise.all(promises);
    });
    expect(mocks.add).toHaveBeenCalledTimes(2);
  } finally {
    request.resolve();
    second.unmount();
    otherClient.clear();
  }
});
