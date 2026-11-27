// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  useBoundFileManagementActions,
  useFileActions,
} from "./use-file-actions";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  archive: vi.fn(),
  unarchive: vi.fn(),
  trash: vi.fn(),
  untrash: vi.fn(),
  scratchpad: vi.fn<(options: { file_id: number }) => Promise<string>>(),
  navigate: vi.fn(),
  success: vi.fn<
    (
      message: string,
      options: {
        action: { label: string; onClick: () => void };
      },
    ) => void
  >(),
  error: vi.fn(),
  warning: vi.fn(),
  hideSent: false,
  canManage: true,
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("sonner", () => ({
  toast: { success: mocks.success, error: mocks.error, warning: mocks.warning },
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  archiveFiles: mocks.archive,
  unarchiveFiles: mocks.unarchive,
  deleteFiles: mocks.trash,
  undeleteFiles: mocks.untrash,
}));
vi.mock("@/integrations/hydrus-api/queries/options", () => ({
  useHydrusHideFromViewOptions: () => ({ hideTrashedFiles: false }),
}));
vi.mock("@/hooks/use-url-with-api-key", () => ({
  useFileActionUrls: () => () => ({
    fileUrl: "file-url",
    thumbnailUrl: "thumbnail-url",
    downloadUrl: "download-url",
  }),
}));
vi.mock("@/integrations/hydrus-api/queries/manage-pages", async () => {
  const { useMutation } = await import("@tanstack/react-query");
  return {
    useAddFilesToScratchpadMutation: () =>
      useMutation({
        mutationKey: ["addFilesToScratchpad"],
        mutationFn: (options: { file_id: number }) => mocks.scratchpad(options),
        onError: (error) =>
          mocks.error("Could not add file to scratchpad", {
            description: error instanceof Error ? error.message : String(error),
          }),
      }),
  };
});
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
  useScratchpadHideSentFiles: () => mocks.hideSent,
}));

let queryClient: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canManage = true;
  mocks.hideSent = false;
  mocks.scratchpad.mockResolvedValue("scratchpad");
  queryClient = new QueryClient();
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.restoreAllMocks();
});

function setup(isInbox: boolean, isTrashed: boolean, isDeleted = false) {
  const source = { type: "searchPage", entryKey: "gallery" } as const;
  const data = {
    file_id: 42,
    is_inbox: isInbox,
    is_trashed: isTrashed,
    is_deleted: isDeleted,
    ext: "png",
    filetype_human: "PNG",
    mime: "image/png",
  };
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    is_inbox: isInbox,
    is_trashed: isTrashed,
    is_deleted: isDeleted,
  });
  return renderHook(
    () => {
      const fileActions = useFileActions(data, {
        includeOpen: true,
        reviewSource: source,
      });
      const managementActions = useBoundFileManagementActions(data, source);
      return { ...fileActions, managementActions };
    },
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
    expect(result.current.groups.map((group) => group.id)).toEqual([
      "navigation",
      "management",
      "pages",
      "external",
    ]);
    const actions = result.current.groups.find(
      (group) => group.id === "management",
    )?.actions;
    expect(actions?.map((action) => action.id)).toEqual(ids);
    expect(actions?.map((action) => action.label)).toEqual(labels);
  },
);

test("opening actions identify their destinations without changing how they open", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const { result } = setup(true, false);
  const openingActions = result.current.groups.flatMap((group) =>
    group.id === "navigation" || group.id === "external" ? group.actions : [],
  );
  const newTabActions = openingActions.filter((action) => action.external);

  expect(newTabActions.map(({ label, href }) => ({ label, href }))).toEqual([
    { label: "Open details in new tab", href: "/file/42" },
    { label: "Open original file", href: "file-url" },
    { label: "Open thumbnail", href: "thumbnail-url" },
  ]);
  act(() => {
    for (const action of newTabActions) action.onClick();
  });
  expect(open.mock.calls).toEqual([
    ["/file/42", "_blank", "noopener,noreferrer"],
    ["file-url", "_blank", "noopener,noreferrer"],
    ["thumbnail-url", "_blank", "noopener,noreferrer"],
  ]);
});

test("converts openInNewTab to in-app navigation and opens raw files in the same window in standalone PWA mode", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const assign = vi.fn();
  const originalLocation = window.location;
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...originalLocation, assign },
  });
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(display-mode: standalone)",
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  try {
    const { result } = setup(true, false);
    const navigationActions =
      result.current.groups.find((group) => group.id === "navigation")
        ?.actions ?? [];
    expect(
      navigationActions.map(({ id, label, href, external }) => ({
        id,
        label,
        href,
        external,
      })),
    ).toEqual([
      {
        id: "open-details",
        label: "Open details",
        href: undefined,
        external: false,
      },
    ]);

    act(() => {
      navigationActions[0].onClick();
    });
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/file/$fileId",
      params: { fileId: "42" },
    });

    const externalActions =
      result.current.groups.find((group) => group.id === "external")?.actions ??
      [];
    const fileActions = externalActions.filter((action) => !action.download);

    expect(
      fileActions.map(({ label, href, external }) => ({
        label,
        href,
        external,
      })),
    ).toEqual([
      { label: "Open original file", href: "file-url", external: false },
      { label: "Open thumbnail", href: "thumbnail-url", external: false },
    ]);

    act(() => {
      for (const action of fileActions) action.onClick();
    });
    expect(open).not.toHaveBeenCalled();
    expect(assign.mock.calls).toEqual([["file-url"], ["thumbnail-url"]]);
  } finally {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.unstubAllGlobals();
  }
});

test.each([
  [true, false, 0, "trash"],
  [true, false, 1, "archive"],
  [false, true, 0, "untrash"],
  [false, true, 1, "unarchive"],
] as const)(
  "menu selection dispatches the explicit operation",
  async (inbox, trashed, index, operation) => {
    const { result } = setup(inbox, trashed);
    const action = result.current.groups.find(
      (group) => group.id === "management",
    )?.actions[index];
    if (!action) throw new Error("Missing management action");
    await act(() => {
      action.onClick();
    });
    expect(mocks[operation]).toHaveBeenCalledWith({ file_id: 42 });
  },
);

test("menus retain disabled actions and an explicit reason when permission is missing", () => {
  mocks.canManage = false;
  const { result } = setup(true, false);
  const actions = result.current.groups.find(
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
  expect(result.current.groups.map((group) => group.id)).toEqual([
    "navigation",
  ]);
});

test("a retained menu action follows the current cached file state", async () => {
  const { result } = setup(false, false);
  const action = result.current.groups.find(
    (group) => group.id === "management",
  )?.actions[1];
  if (!action) throw new Error("Missing Unarchive action");
  expect(action.label).toBe("Unarchive");
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    is_inbox: true,
  });
  await act(() => action.onClick());
  expect(mocks.archive).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(queryClient.isMutating()).toBe(0));
  queryClient.setQueryData(["getSingleFileMetadata", 42], {
    file_id: 42,
    is_inbox: false,
  });
  await act(() => action.onClick());
  expect(mocks.unarchive).toHaveBeenCalledWith({ file_id: 42 });
  expect(mocks.archive).toHaveBeenCalledTimes(1);
});

test("scratchpad completion feedback and source hiding survive the initiating menu unmount", async () => {
  let release: ((pageKey: string) => void) | undefined;
  mocks.scratchpad.mockReturnValueOnce(
    new Promise<string>((resolve) => {
      release = resolve;
    }),
  );
  mocks.hideSent = true;
  const sourceKey = ["searchFiles", "searchPage", "gallery"];
  queryClient.setQueryData(sourceKey, { file_ids: [42, 43] });
  const owner = setup(true, false);
  const action = owner.result.current.groups.find(
    (group) => group.id === "pages",
  )?.actions[0];
  if (!action) throw new Error("Missing scratchpad action");
  act(() => action.onClick());
  owner.unmount();
  const reopened = setup(true, false);
  expect(
    reopened.result.current.groups.find((group) => group.id === "pages")
      ?.actions[0],
  ).toMatchObject({ isPending: true, disabled: true });
  await act(() => {
    if (!release) throw new Error("Missing scratchpad resolver");
    release("scratchpad-key");
  });
  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(queryClient.getQueryData(sourceKey)).toMatchObject({
    file_ids: [42, 43],
    hyaway: { hiddenFileIds: [42] },
  });
  const [message, options] = mocks.success.mock.calls[0];
  expect(message).toBe("Added to scratchpad");
  expect(options.action.label).toBe("Open scratchpad");
  options.action.onClick();
  expect(mocks.navigate).toHaveBeenCalledWith({
    to: "/pages/$pageId",
    params: { pageId: "scratchpad-key" },
  });
  await waitFor(() => {
    expect(
      reopened.result.current.groups.find((group) => group.id === "pages")
        ?.actions[0],
    ).toMatchObject({ isPending: false, disabled: false });
  });
});

test("scratchpad failure after menu unmount is reported rather than silently lost", async () => {
  const error = new Error("Scratchpad failed");
  mocks.scratchpad.mockRejectedValueOnce(error);
  const owner = setup(true, false);
  const action = owner.result.current.groups.find(
    (group) => group.id === "pages",
  )?.actions[0];
  if (!action) throw new Error("Missing scratchpad action");
  act(() => action.onClick());
  owner.unmount();
  await waitFor(() => {
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not add file to scratchpad",
      {
        description: error.message,
      },
    );
  });
  expect(mocks.success).not.toHaveBeenCalled();
});

test.each([
  [true, false, 0, "trash", "Could not trash file"],
  [true, false, 1, "archive", "Could not archive file"],
  [false, true, 0, "untrash", "Could not restore file from trash"],
  [false, true, 1, "unarchive", "Could not unarchive file"],
] as const)(
  "management menu reports %s/%s failure once after unmount",
  async (inbox, trashed, index, operation, message) => {
    mocks[operation].mockRejectedValueOnce(new Error("Request rejected"));
    const owner = setup(inbox, trashed);
    const action = owner.result.current.groups.find(
      (group) => group.id === "management",
    )?.actions[index];
    if (!action) throw new Error("Missing management action");
    act(() => action.onClick());
    owner.unmount();
    await waitFor(() =>
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message, {
        description: "Request rejected",
      }),
    );
  },
);

test("scratchpad menu exposes refusal reasons and rechecks before dispatch", async () => {
  const { result, rerender } = setup(true, false);
  mocks.canManage = false;
  rerender();
  const action = result.current.groups.find((group) => group.id === "pages")
    ?.actions[0];
  if (!action) throw new Error("Missing scratchpad action");
  expect(action).toMatchObject({
    disabled: true,
    title: "No permission to manage Hydrus pages.",
  });
  await act(() => action.onClick());
  expect(mocks.scratchpad).not.toHaveBeenCalled();
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
    "No permission to manage Hydrus pages.",
  );
});

test("all explicit management actions remain disabled for permanently deleted files", () => {
  const { result } = setup(false, false, true);
  for (const action of [
    result.current.managementActions.archive,
    result.current.managementActions.trash,
  ]) {
    expect(action.disabled).toBe(true);
    expect(action.title).toBeTruthy();
    act(() => action.onClick());
  }
  expect(mocks.archive).not.toHaveBeenCalled();
  expect(mocks.unarchive).not.toHaveBeenCalled();
  expect(mocks.trash).not.toHaveBeenCalled();
  expect(mocks.untrash).not.toHaveBeenCalled();
});

test("resolved actions and menu actions share the same per-file pending guard", async () => {
  let release: (() => void) | undefined;
  mocks.archive.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  const { result } = setup(true, false);
  const trash = result.current.managementActions.trash;
  act(() => result.current.managementActions.archive.onClick());
  act(() => trash.onClick());
  expect(mocks.trash).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(result.current.managementActions.trash.isPending).toBe(true),
  );
  const menuTrash = result.current.groups.find(
    (group) => group.id === "management",
  )?.actions[0];
  expect(menuTrash?.disabled).toBe(true);
  await act(() => {
    if (!release) throw new Error("Missing archive resolver");
    release();
  });
  await waitFor(() =>
    expect(result.current.managementActions.trash.disabled).toBe(false),
  );
});

test.each([
  ["archive", "archive", "unarchive"],
  ["trash", "trash", "untrash"],
] as const)(
  "a retained paired action reads current state and dispatches %s/%s/%s",
  async (binding, forward, reverse) => {
    const { result } = setup(true, false);
    const action = result.current.managementActions[binding];
    act(() => action.onClick());
    await waitFor(() => expect(mocks[forward]).toHaveBeenCalledOnce());
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    act(() => action.onClick());
    await waitFor(() => expect(mocks[reverse]).toHaveBeenCalledOnce());
    expect(mocks[forward]).toHaveBeenCalledTimes(1);
  },
);

test("paired actions use the supplied gallery reader without fetching detail metadata", async () => {
  const data = {
    file_id: 42,
    is_inbox: true,
    is_trashed: false,
    is_deleted: false,
    ext: "png",
    filetype_human: "PNG",
    mime: "image/png",
    hash: "test",
    width: 100,
    height: 100,
    size: 1,
    duration: null,
    has_audio: false,
    num_frames: null,
    num_words: null,
    filetype_enum: 2,
    filetype_forced: false,
  };
  const { result } = renderHook(
    () =>
      useBoundFileManagementActions(data, undefined, () => ({
        ...data,
        is_inbox: false,
      })),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  const action = result.current.archive;
  expect(action.label).toBe("Archive");
  act(() => action.onClick());
  await waitFor(() => expect(mocks.unarchive).toHaveBeenCalledOnce());
  expect(mocks.archive).not.toHaveBeenCalled();
  expect(
    queryClient.getQueryState(["getSingleFileMetadata", 42]),
  ).toBeUndefined();
});

test("paired actions refuse missing state instead of guessing an operation", () => {
  const { result } = setup(true, false);
  const action = result.current.managementActions.archive;
  queryClient.removeQueries({ queryKey: ["getSingleFileMetadata", 42] });
  act(() => action.onClick());
  expect(mocks.warning).toHaveBeenCalledExactlyOnceWith(
    "The current file state is unavailable.",
  );
  expect(mocks.archive).not.toHaveBeenCalled();
  expect(mocks.unarchive).not.toHaveBeenCalled();
});

test("paired action presentation follows file state", () => {
  const target = {
    file_id: 42,
    is_inbox: true,
    is_trashed: false,
    is_deleted: false,
  };
  const { result, rerender } = renderHook(
    ({ data }) => useBoundFileManagementActions(data),
    {
      initialProps: { data: target },
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      ),
    },
  );
  const archive = result.current.archive;
  const trash = result.current.trash;
  expect(archive.label).toBe("Archive");
  expect(trash.label).toBe("Trash");
  expect(trash.variant).toBe("destructive");
  rerender({ data: { ...target, is_inbox: false, is_trashed: true } });
  expect(result.current.archive.label).toBe("Unarchive");
  expect(result.current.archive.icon).not.toBe(archive.icon);
  expect(result.current.trash.label).toBe("Undelete");
  expect(result.current.trash.icon).not.toBe(trash.icon);
  expect(result.current.trash.variant).toBeUndefined();
});
