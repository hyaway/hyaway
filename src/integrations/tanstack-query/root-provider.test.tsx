// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  MutationObserver,
  QueryObserver,
  onlineManager,
} from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getContext } from "./root-provider";

const { queryClient } = getContext();

describe("local Hydrus connectivity", () => {
  beforeEach(() => {
    onlineManager.setOnline(false);
  });

  afterEach(() => {
    queryClient.clear();
    onlineManager.setOnline(true);
    vi.useRealTimers();
  });

  it("fetches queries when the browser reports no internet connection", async () => {
    const queryFn = vi.fn().mockResolvedValue({ reachable: true });

    await expect(
      queryClient.fetchQuery({
        queryKey: ["local-hydrus"],
        queryFn,
      }),
    ).resolves.toEqual({ reachable: true });
    expect(queryFn).toHaveBeenCalledOnce();
  });

  it("recovers an active failed query when connectivity returns", async () => {
    const queryFn = vi
      .fn()
      .mockRejectedValueOnce(new Error("Unreachable"))
      .mockResolvedValue("connected");
    const observer = new QueryObserver(queryClient, {
      queryKey: ["reconnect"],
      queryFn,
      retry: false,
    });
    queryClient.mount();
    const unsubscribe = observer.subscribe(() => {});
    try {
      await vi.waitFor(() =>
        expect(observer.getCurrentResult().isError).toBe(true),
      );
      onlineManager.setOnline(true);
      await vi.waitFor(() =>
        expect(observer.getCurrentResult().data).toBe("connected"),
      );
    } finally {
      unsubscribe();
      queryClient.unmount();
    }
  });

  it("executes mutations instead of queuing them until internet returns", async () => {
    const mutationFn = vi.fn().mockResolvedValue(undefined);
    const mutation = new MutationObserver(queryClient, { mutationFn });

    await mutation.mutate({ fileId: 123 });

    expect(mutationFn).toHaveBeenCalledWith({ fileId: 123 }, expect.anything());
    expect(mutation.getCurrentResult().isPaused).toBe(false);
  });

  it("retries failed local requests and surfaces their error while offline", async () => {
    vi.useFakeTimers();
    const error = new Error("Hydrus is unreachable");
    const queryFn = vi.fn().mockRejectedValue(error);
    const result = queryClient.fetchQuery({
      queryKey: ["unreachable-hydrus"],
      queryFn,
    });
    const assertion = expect(result).rejects.toThrow(error);

    await vi.runAllTimersAsync();
    await assertion;
    expect(queryFn).toHaveBeenCalledTimes(4);
  });
});
