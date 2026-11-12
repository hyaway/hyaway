// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileManagementActions } from "./use-file-management-actions";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  archive: vi.fn<() => Promise<void>>(),
  trash: vi.fn<() => Promise<void>>(),
  error: vi.fn(),
  canManage: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  deleteFiles: mocks.trash,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canManage,
    isFetched: true,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: true }),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));
let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canManage = true;
  mocks.archive.mockResolvedValue(undefined);
  mocks.trash.mockResolvedValue(undefined);
  client = new QueryClient();
});
afterEach(() => {
  cleanup();
  client.clear();
});
function setup() {
  return renderHook(useFileManagementActions, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
test("configured Archive stays Archive without requiring any file metadata", async () => {
  const { result } = setup();
  act(() => expect(result.current.run("archive", 42)).toBe(true));
  await waitFor(() =>
    expect(mocks.archive).toHaveBeenCalledExactlyOnceWith({ file_id: 42 }),
  );
});
test("a pending request guards repeated events across owners and survives menu closure", async () => {
  let release: (() => void) | undefined;
  mocks.archive.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const first = setup();
  act(() => {
    first.result.current.run("archive", 42);
    expect(first.result.current.run("trash", 42)).toBe(false);
  });
  first.unmount();
  const reopened = setup();
  expect(reopened.result.current.isPending(42)).toBe(true);
  act(() => expect(reopened.result.current.run("trash", 43)).toBe(true));
  await waitFor(() =>
    expect(mocks.trash).toHaveBeenCalledExactlyOnceWith({ file_id: 43 }),
  );
  await act(() => {
    if (!release) throw new Error("Missing resolver");
    release();
  });
  await waitFor(() =>
    expect(reopened.result.current.isPending(42)).toBe(false),
  );
});
test("Trash preserves source-scoped hiding", async () => {
  const key = ["searchFiles", "searchPage", "source"];
  const other = ["searchFiles", "searchPage", "other"];
  client.setQueryData(key, { file_ids: [42, 43] });
  client.setQueryData(other, { file_ids: [42, 43] });
  const { result } = setup();
  act(() =>
    result.current.run("trash", 42, { type: "searchPage", entryKey: "source" }),
  );
  await waitFor(() =>
    expect(client.getQueryData(key)).toMatchObject({
      hyaway: { hiddenFileIds: [42] },
    }),
  );
  expect(client.getQueryData(other)).toEqual({ file_ids: [42, 43] });
});
test("permission refusal and request failure are visible", async () => {
  mocks.canManage = false;
  const { result, rerender } = setup();
  act(() => expect(result.current.run("archive", 42)).toBe(false));
  expect(mocks.error).toHaveBeenCalledWith(
    "No permission to archive or trash files.",
  );
  mocks.canManage = true;
  rerender();
  mocks.archive.mockRejectedValueOnce(new Error("Rejected"));
  act(() => result.current.run("archive", 42));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith("Could not archive file", {
      description: "Rejected",
    }),
  );
});
