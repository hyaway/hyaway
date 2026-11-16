// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileRatingActions } from "./use-file-rating-actions";
import type { ReactNode } from "react";
import type {
  FileMetadata,
  SetRatingOptions,
} from "@/integrations/hydrus-api/models";
import { ServiceType } from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  setRating: vi.fn<(options: SetRatingOptions) => Promise<void>>(),
  error: vi.fn(),
  readOnly: new Set<string>(),
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  setRating: mocks.setRating,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({ hasPermission: () => true, isFetched: true }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useGetServicesQuery: () => ({
    data: {
      services: {
        like: { type: ServiceType.RATING_LIKE },
        count: { type: ServiceType.RATING_INC_DEC },
        stars: {
          type: ServiceType.RATING_NUMERICAL,
          min_stars: 0,
          max_stars: 5,
        },
      },
    },
  }),
}));
vi.mock("@/stores/ratings-settings-store", () => ({
  useReadOnlyRatingServiceKeys: () => mocks.readOnly,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.readOnly.clear();
  mocks.setRating.mockResolvedValue(undefined);
  client = new QueryClient();
  client.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    ratings: { like: false, count: 3 },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function setup() {
  return renderHook(useFileRatingActions, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
async function settled() {
  await waitFor(() =>
    expect(client.isMutating({ mutationKey: ["setRating"] })).toBe(0),
  );
}
test.each([
  ["like", true],
  ["like", false],
  ["stars", 0],
  ["stars", 3],
] as const)(
  "retained quick-rating toggles set and clear %s=%s from the latest cache",
  async (serviceKey, value) => {
    client.setQueryData(["getSingleFileMetadata", 42], {
      file_id: 42,
      ratings: { [serviceKey]: null },
    });
    const { result } = setup();
    const toggle = result.current.toggleRating;
    for (const [index, expected] of [value, null, value].entries()) {
      act(() => toggle({ type: "set", serviceKey, value }, 42));
      await settled();
      expect(mocks.setRating).toHaveBeenNthCalledWith(index + 1, {
        file_id: 42,
        rating_service_key: serviceKey,
        rating: expected,
      });
    }
  },
);

test.each([1, -1] as const)(
  "quick inc/dec keeps adjusting by %s instead of clearing",
  async (delta) => {
    const { result } = setup();
    const toggle = result.current.toggleRating;
    for (const [index, expected] of [3 + delta, 3 + delta * 2].entries()) {
      act(() => toggle({ type: "adjust", serviceKey: "count", delta }, 42));
      await settled();
      expect(mocks.setRating).toHaveBeenNthCalledWith(index + 1, {
        file_id: 42,
        rating_service_key: "count",
        rating: expected,
      });
    }
  },
);

test("unknown current ratings cannot silently turn a toggle into an unconditional set", () => {
  client.setQueryData(["getSingleFileMetadata", 42], { file_id: 42 });
  const { result } = setup();
  act(() =>
    result.current.toggleRating(
      { type: "set", serviceKey: "like", value: true },
      42,
    ),
  );
  expect(mocks.setRating).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledWith(
    "Load the current rating before toggling it.",
  );
});
test("gallery count actions can use their own batch cache without a detail-page query", async () => {
  client.clear();
  const key = ["getFilesMetadata", [42], false];
  client.setQueryData(key, {
    metadata: [{ file_id: 42, ratings: { count: 3 } }],
  });
  const { result } = renderHook(
    () =>
      useFileRatingActions((queryClient, fileId) =>
        queryClient
          .getQueryData<{ metadata: Array<FileMetadata> }>(key)
          ?.metadata.find((file) => file.file_id === fileId),
      ),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
  const setRating = result.current.setRating;
  act(() => setRating({ type: "adjust", serviceKey: "count", delta: 1 }, 42));
  await settled();
  act(() =>
    expect(
      setRating({ type: "adjust", serviceKey: "count", delta: 1 }, 42),
    ).toEqual({ value: 5, previousValue: 4 }),
  );
  await settled();
  expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
});
test("retained count actions read current cache values: 3 to 4 to 5", async () => {
  const { result } = setup();
  const setRating = result.current.setRating;
  act(() =>
    expect(
      setRating({ type: "adjust", serviceKey: "count", delta: 1 }, 42),
    ).toEqual({ value: 4, previousValue: 3 }),
  );
  await settled();
  act(() =>
    expect(
      setRating({ type: "adjust", serviceKey: "count", delta: 1 }, 42),
    ).toEqual({ value: 5, previousValue: 4 }),
  );
  await settled();
  expect(mocks.setRating).toHaveBeenLastCalledWith({
    file_id: 42,
    rating_service_key: "count",
    rating: 5,
  });
});
test("failure rolls back only the failed service and notifies after the owner unmounts", async () => {
  let reject: ((error: Error) => void) | undefined;
  mocks.setRating.mockReturnValueOnce(
    new Promise<void>((_resolve, fail) => {
      reject = fail;
    }),
  );
  const owner = setup();
  act(() =>
    owner.result.current.setRating(
      { type: "set", serviceKey: "like", value: true },
      42,
    ),
  );
  await waitFor(() => expect(mocks.setRating).toHaveBeenCalledOnce());
  act(() =>
    owner.result.current.setRating(
      { type: "adjust", serviceKey: "count", delta: 1 },
      42,
    ),
  );
  await waitFor(() => expect(mocks.setRating).toHaveBeenCalledTimes(2));
  owner.unmount();
  await act(() => {
    if (!reject) throw new Error("Missing rejection handler");
    reject(new Error("Rejected"));
  });
  await settled();
  expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual({
    file_id: 42,
    ratings: { like: false, count: 4 },
  });
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "Could not set file rating",
    { description: "Rejected" },
  );
  const reopened = setup();
  act(() =>
    expect(
      reopened.result.current.setRating(
        { type: "set", serviceKey: "like", value: true },
        42,
      ),
    ).toEqual({ value: true, previousValue: false }),
  );
  await settled();
});
test("pending edits block the same service before render, not unrelated services", async () => {
  let release: (() => void) | undefined;
  mocks.setRating.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const first = setup();
  const second = setup();
  act(() => {
    first.result.current.setRating(
      { type: "set", serviceKey: "like", value: true },
      42,
    );
    expect(
      second.result.current.setRating(
        { type: "set", serviceKey: "like", value: false },
        42,
      ),
    ).toBeUndefined();
    expect(
      second.result.current.setRating(
        { type: "adjust", serviceKey: "count", delta: 1 },
        42,
      ),
    ).toEqual({ value: 4, previousValue: 3 });
  });
  await act(() => {
    if (!release) throw new Error("Missing resolver");
    release();
  });
  await settled();
  expect(mocks.setRating).toHaveBeenCalledTimes(2);
});
test("unknown prior state is not fabricated, and read-only services refuse writes", async () => {
  client.removeQueries({ queryKey: ["getSingleFileMetadata", 42] });
  const { result, rerender } = setup();
  act(() =>
    expect(
      result.current.setRating(
        { type: "set", serviceKey: "like", value: true },
        42,
      ),
    ).toEqual({ value: true, previousValue: undefined }),
  );
  await settled();
  mocks.readOnly.add("like");
  rerender();
  act(() =>
    expect(
      result.current.setRating(
        { type: "set", serviceKey: "like", value: false },
        42,
      ),
    ).toBeUndefined(),
  );
  expect(mocks.error).toHaveBeenCalledWith(
    "The selected rating service is read-only.",
  );
});
