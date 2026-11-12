// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ContentUpdateAction, TagStatus } from "../models";
import { useUpdateFileTagsMutation } from "./tags";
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
  client = new QueryClient();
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
test("failed tag edits preserve unrelated concurrent changes and can be retried", async () => {
  client.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    tags: {
      local: { display_tags: {}, storage_tags: { [TagStatus.CURRENT]: [] } },
    },
  });
  let reject: ((error: Error) => void) | undefined;
  mocks.update.mockReturnValueOnce(
    new Promise<void>((_resolve, fail) => {
      reject = fail;
    }),
  );
  const { result } = setup();
  act(() =>
    result.current.mutate({
      file_id: 42,
      changes: [
        { serviceKey: "local", tag: "failed", action: ContentUpdateAction.ADD },
      ],
    }),
  );
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  await act(async () => {
    await result.current.mutateAsync({
      file_id: 42,
      changes: [
        { serviceKey: "local", tag: "keep", action: ContentUpdateAction.ADD },
      ],
    });
  });
  await act(() => {
    if (!reject) throw new Error("Missing rejection handler");
    reject(new Error("Rejected"));
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(client.getQueryData(["getSingleFileMetadata", 42])).toEqual({
    file_id: 42,
    tags: {
      local: {
        display_tags: {},
        storage_tags: { [TagStatus.CURRENT]: ["keep"] },
      },
    },
  });
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "Could not update file tags",
    { description: "Rejected" },
  );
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
