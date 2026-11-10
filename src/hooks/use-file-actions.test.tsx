// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { useFileActions } from "./use-file-actions";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  unarchive: vi.fn(),
  trash: vi.fn(),
  untrash: vi.fn(),
  canManage: true,
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useFullFileIdUrl: () => ({ url: "file-url" }),
  useThumbnailUrl: () => ({ url: "thumbnail-url" }),
  useDownloadFileIdUrl: () => "download-url",
}));
vi.mock("@/integrations/hydrus-api/queries/manage-files", () => ({
  useArchiveFilesMutation: () => ({ mutateAsync: mocks.archive }),
  useUnarchiveFilesMutation: () => ({ mutateAsync: mocks.unarchive }),
  useDeleteFilesMutation: () => ({ mutateAsync: mocks.trash }),
  useUndeleteFilesMutation: () => ({ mutateAsync: mocks.untrash }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-pages", () => ({
  useAddFilesToScratchpadMutation: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/access", () => ({
  useApiVersionQuery: () => ({ data: { version: 999 } }),
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    isFetched: true,
    hasPermission: () => mocks.canManage,
  }),
}));
vi.mock("@/stores/scratchpad-settings-store", () => ({
  useScratchpadHideSentFiles: () => false,
}));

let queryClient: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canManage = true;
  queryClient = new QueryClient();
});
afterEach(() => {
  cleanup();
  queryClient.clear();
});

function setup(isInbox: boolean, isTrashed: boolean, isDeleted = false) {
  const source = { type: "searchPage", entryKey: "gallery" } as const;
  return renderHook(
    () =>
      useFileActions(
        {
          file_id: 42,
          is_inbox: isInbox,
          is_trashed: isTrashed,
          is_deleted: isDeleted,
          ext: "png",
          filetype_human: "PNG",
          mime: "image/png",
        },
        { includeOpen: true, reviewSource: source },
      ),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
}

test.each([
  [true, false, ["delete", "archive"], ["Trash", "Archive"]],
  [false, true, ["undelete", "unarchive"], ["Undelete", "Unarchive"]],
])(
  "menus preserve adaptive labels and order",
  (inbox, trashed, ids, labels) => {
    const { result } = setup(inbox, trashed);
    expect(result.current.map((group) => group.id)).toEqual([
      "navigation",
      "management",
      "pages",
      "external",
    ]);
    const actions = result.current.find(
      (group) => group.id === "management",
    )?.actions;
    expect(actions?.map((action) => action.id)).toEqual(ids);
    expect(actions?.map((action) => action.label)).toEqual(labels);
  },
);

test.each([
  [true, false, 0, "trash"],
  [true, false, 1, "archive"],
  [false, true, 0, "untrash"],
  [false, true, 1, "unarchive"],
] as const)(
  "menu selection dispatches the explicit operation",
  async (inbox, trashed, index, operation) => {
    const { result } = setup(inbox, trashed);
    const action = result.current.find((group) => group.id === "management")
      ?.actions[index];
    if (!action) throw new Error("Missing management action");
    await act(() => {
      action.onClick();
    });
    expect(mocks[operation]).toHaveBeenCalledWith(
      operation === "trash"
        ? {
            file_id: 42,
            reviewSource: { type: "searchPage", entryKey: "gallery" },
          }
        : { file_id: 42 },
    );
  },
);

test("menus retain disabled actions and an explicit reason when permission is missing", () => {
  mocks.canManage = false;
  const { result } = setup(true, false);
  const actions = result.current.find(
    (group) => group.id === "management",
  )?.actions;
  expect(actions).toHaveLength(2);
  for (const action of actions ?? []) {
    expect(action.disabled).toBe(true);
    expect(action.title).toBe("No permission to archive or trash files.");
  }
});

test("permanently deleted files still omit management actions", () => {
  const { result } = setup(false, false, true);
  expect(result.current.map((group) => group.id)).toEqual(["navigation"]);
});
