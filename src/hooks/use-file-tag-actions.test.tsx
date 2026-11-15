// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileTagActions } from "./use-file-tag-actions";
import type {
  FileMetadata,
  UpdateFileTagsOptions,
} from "@/integrations/hydrus-api/models";
import {
  ContentUpdateAction,
  TagStatus,
} from "@/integrations/hydrus-api/models";

const mocks = vi.hoisted(() => ({
  update: vi.fn<(options: UpdateFileTagsOptions) => Promise<void>>(),
  error: vi.fn(),
  canEdit: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  updateFileTags: mocks.update,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    isFetched: true,
    hasPermission: () => mocks.canEdit,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/services", () => ({
  useLocalTagServices: () => ({
    localTagServicesByKey: new Map([["tags", { name: "My tags" }]]),
  }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

let client: QueryClient;
const key = ["getFilesMetadata", [42], false];
beforeEach(() => {
  vi.clearAllMocks();
  mocks.canEdit = true;
  mocks.update.mockResolvedValue(undefined);
  client = new QueryClient();
  client.setQueryData(key, {
    metadata: [
      {
        file_id: 42,
        tags: {
          tags: {
            storage_tags: { [TagStatus.CURRENT]: ["reviewed"] },
            display_tags: {},
          },
        },
      },
    ],
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function setup() {
  return renderHook(
    () =>
      useFileTagActions((queryClient, fileId) =>
        queryClient
          .getQueryData<{ metadata: Array<FileMetadata> }>(key)
          ?.metadata.find((file) => file.file_id === fileId),
      ),
    {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    },
  );
}

test("tag removal uses gallery storage state and only updates cache after success", async () => {
  let release: (() => void) | undefined;
  mocks.update.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const { result } = setup();
  act(() =>
    result.current.updateTag(
      { type: "remove", serviceKey: "tags", tag: "reviewed" },
      42,
    ),
  );
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  expect(mocks.update.mock.calls[0][0]).toEqual({
    file_id: 42,
    changes: [
      {
        serviceKey: "tags",
        tag: "reviewed",
        action: ContentUpdateAction.DELETE,
      },
    ],
  });
  expect(client.getQueryData(key)).toMatchObject({
    metadata: [
      {
        tags: { tags: { storage_tags: { [TagStatus.CURRENT]: ["reviewed"] } } },
      },
    ],
  });
  await act(() => {
    if (!release) throw new Error("Missing tag resolver.");
    release();
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(client.getQueryData(key)).toMatchObject({
    metadata: [
      { tags: { tags: { storage_tags: { [TagStatus.CURRENT]: [] } } } },
    ],
  });
  expect(client.getQueryState(["getSingleFileMetadata", 42])).toBeUndefined();
});

test("unchanged known tags do not dispatch and unknown tags are not treated as empty", async () => {
  const { result } = setup();
  act(() =>
    result.current.updateTag(
      { type: "add", serviceKey: "tags", tag: "reviewed" },
      42,
    ),
  );
  expect(mocks.update).not.toHaveBeenCalled();
  client.setQueryData(key, { metadata: [{ file_id: 42 }] });
  act(() =>
    result.current.updateTag(
      { type: "remove", serviceKey: "tags", tag: "reviewed" },
      42,
    ),
  );
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  expect(client.getQueryData(key)).toEqual({ metadata: [{ file_id: 42 }] });
});

test("pending tags are scoped to file and domain and rechecked before rerender", async () => {
  let release: (() => void) | undefined;
  mocks.update.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const { result } = setup();
  const operation = {
    type: "remove",
    serviceKey: "tags",
    tag: "reviewed",
  } as const;
  act(() => {
    result.current.updateTag(operation, 42);
    result.current.updateTag(operation, 42);
  });
  await waitFor(() => expect(mocks.update).toHaveBeenCalledOnce());
  expect(result.current.isPending("tags", 42)).toBe(true);
  expect(result.current.isPending("tags", 43)).toBe(false);
  expect(result.current.isPending("other", 42)).toBe(false);
  await act(() => {
    if (!release) throw new Error("Missing tag resolver.");
    release();
  });
});

test("missing permission or service prevents dispatch with explicit feedback", () => {
  mocks.canEdit = false;
  const { result, rerender } = setup();
  act(() =>
    result.current.updateTag(
      { type: "add", serviceKey: "tags", tag: "new" },
      42,
    ),
  );
  expect(mocks.error).toHaveBeenLastCalledWith(
    "No permission to edit file tags.",
  );
  mocks.canEdit = true;
  rerender();
  act(() =>
    result.current.updateTag(
      { type: "add", serviceKey: "missing", tag: "new" },
      42,
    ),
  );
  expect(mocks.error).toHaveBeenLastCalledWith(
    "The selected local tag domain is unavailable.",
  );
  expect(mocks.update).not.toHaveBeenCalled();
});

test("tag failures report after the initiating runtime unmounts and retain storage state", async () => {
  let reject: ((error: Error) => void) | undefined;
  mocks.update.mockReturnValueOnce(
    new Promise<void>((_resolve, fail) => {
      reject = fail;
    }),
  );
  const owner = setup();
  act(() =>
    owner.result.current.updateTag(
      { type: "remove", serviceKey: "tags", tag: "reviewed" },
      42,
    ),
  );
  owner.unmount();
  await act(() => {
    if (!reject) throw new Error("Missing tag failure resolver.");
    reject(new Error("Tag update rejected"));
  });
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not update file tags",
      { description: "Tag update rejected" },
    ),
  );
  expect(client.getQueryData(key)).toMatchObject({
    metadata: [
      {
        tags: { tags: { storage_tags: { [TagStatus.CURRENT]: ["reviewed"] } } },
      },
    ],
  });
});
