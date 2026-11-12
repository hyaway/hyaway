// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from "@tanstack/react-query";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { FileNotesSection } from "./file-notes-section";
import type {
  FileMetadata,
  SetNotesResponse,
} from "@/integrations/hydrus-api/models";
import type {
  DeleteNotesOptions,
  SetNotesOptions,
} from "@/integrations/hydrus-api/api-client";

const mocks = vi.hoisted(() => ({
  save: vi.fn<(options: SetNotesOptions) => Promise<SetNotesResponse>>(),
  remove: vi.fn<(options: DeleteNotesOptions) => Promise<void>>(),
  error: vi.fn(),
  canEdit: true,
}));
vi.mock("@/integrations/hydrus-api/api-client", () => ({
  setNotes: mocks.save,
  deleteNotes: mocks.remove,
}));
vi.mock("@/integrations/hydrus-api/queries/permissions", () => ({
  usePermissions: () => ({
    hasPermission: () => mocks.canEdit,
    isFetched: true,
  }),
}));
vi.mock("@/stores/file-viewer-settings-store", () => ({
  useNotesOpenExpanded: () => true,
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error } }));

let client: QueryClient;
function metadata(notes?: Record<string, string>, file_id = 42): FileMetadata {
  return {
    file_id,
    notes,
    duration: null,
    ext: "png",
    filetype_enum: 1,
    filetype_forced: false,
    filetype_human: "PNG",
    has_audio: null,
    hash: "fixture",
    height: 200,
    width: 200,
    mime: "image/png",
    num_frames: null,
    num_words: null,
    size: 1,
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.canEdit = true;
  mocks.save.mockImplementation((options) =>
    Promise.resolve({ version: 96, hydrus_version: 692, notes: options.notes }),
  );
  mocks.remove.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(
    ["getSingleFileMetadata", 42],
    metadata({ original: "before", other: "keep" }),
  );
});
afterEach(() => {
  cleanup();
  client.clear();
});
function Notes({ fileId = 42 }: { fileId?: number }) {
  const { data } = useQuery<FileMetadata>({
    queryKey: ["getSingleFileMetadata", fileId],
    enabled: false,
  });
  if (!data) throw new Error("Missing test metadata");
  return <FileNotesSection key={fileId} data={data} />;
}
function setup() {
  return render(
    <QueryClientProvider client={client}>
      <Notes />
    </QueryClientProvider>,
  );
}
async function editOriginal() {
  fireEvent.click(
    screen.getByRole("button", { name: "Actions for note original" }),
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit" }));
  return screen.findByLabelText("Content");
}
function submit() {
  const form = screen
    .getByRole("button", { name: "Save note" })
    .closest("form");
  if (!form) throw new Error("Missing editor form");
  fireEvent.submit(form);
}

test("adds a note, preserves content whitespace, and closes the editor only after success", async () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Add note" }));
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: " new " },
  });
  fireEvent.change(screen.getByLabelText("Content"), {
    target: { value: " text \n" },
  });
  submit();
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledExactlyOnceWith({
      file_id: 42,
      notes: { new: " text \n" },
      merge_cleverly: false,
    }),
  );
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Save note" })).toBeNull(),
  );
  expect(
    client.getQueryData<FileMetadata>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({ original: "before", other: "keep", new: " text \n" });
});

test("validation and live name conflicts stay inline without discarding the draft", async () => {
  setup();
  fireEvent.click(screen.getByRole("button", { name: "Add note" }));
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: " " } });
  submit();
  await screen.findByText("Note name is required.");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "new" } });
  submit();
  await screen.findByText("Note content is required.");
  fireEvent.change(screen.getByLabelText("Content"), {
    target: { value: "draft" },
  });
  await act(() => {
    client.setQueryData(
      ["getSingleFileMetadata", 42],
      metadata({ original: "before", new: "arrived while editing" }),
    );
  });
  submit();
  await screen.findByText("A note with this name already exists.");
  expect(screen.getByLabelText("Content")).toHaveProperty("value", "draft");
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.error).not.toHaveBeenCalled();
});

test("unchanged edits close without dispatching a request", async () => {
  setup();
  await editOriginal();
  submit();
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Save note" })).toBeNull(),
  );
  expect(mocks.save).not.toHaveBeenCalled();
});

test("save failures stay inline and retain the draft", async () => {
  mocks.save.mockRejectedValueOnce(new Error("Save rejected"));
  setup();
  const content = await editOriginal();
  fireEvent.change(content, { target: { value: "unsaved draft" } });
  submit();
  await screen.findByText("Save rejected");
  expect(screen.getByLabelText("Content")).toHaveProperty(
    "value",
    "unsaved draft",
  );
  expect(
    screen.getByRole("button", { name: "Save note" }).hasAttribute("disabled"),
  ).toBe(false);
  expect(mocks.error).not.toHaveBeenCalled();
});

test("repeated rename submissions are guarded before the editor rerenders", async () => {
  let release: ((response: SetNotesResponse) => void) | undefined;
  mocks.save.mockReturnValueOnce(
    new Promise<SetNotesResponse>((resolve) => {
      release = resolve;
    }),
  );
  setup();
  await editOriginal();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "renamed" },
  });
  submit();
  submit();
  await screen.findByText(
    "A note operation is already in progress for this file and note name.",
  );
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  await act(() => {
    if (!release) throw new Error("Missing resolver");
    release({ version: 96, hydrus_version: 692, notes: { renamed: "before" } });
  });
  await waitFor(() =>
    expect(screen.queryByRole("button", { name: "Save note" })).toBeNull(),
  );
});

test("partial rename failures keep the editor and display both saved and old names", async () => {
  mocks.remove.mockRejectedValueOnce(new Error("Deletion rejected"));
  setup();
  await editOriginal();
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "renamed" },
  });
  submit();
  await screen.findByText(
    'Saved note "renamed", but could not delete the old note "original": Deletion rejected',
  );
  expect(screen.getByRole("button", { name: "Save note" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Actions for note renamed" }),
  ).toBeTruthy();
  expect(
    client.getQueryData<FileMetadata>(["getSingleFileMetadata", 42])?.notes,
  ).toEqual({
    original: "before",
    renamed: "before",
    other: "keep",
  });
});

test("delete failures show explicit feedback and leave the note visible", async () => {
  mocks.remove.mockRejectedValueOnce(new Error("Delete rejected"));
  setup();
  fireEvent.click(
    screen.getByRole("button", { name: "Actions for note original" }),
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not delete file note",
      { description: "Delete rejected" },
    ),
  );
  expect(
    screen.getByRole("button", { name: "Actions for note original" }),
  ).toBeTruthy();
});

test("late save failures are notified after leaving the editor rather than silently lost", async () => {
  let reject: ((error: Error) => void) | undefined;
  mocks.save.mockReturnValueOnce(
    new Promise<SetNotesResponse>((_resolve, fail) => {
      reject = fail;
    }),
  );
  const owner = setup();
  const content = await editOriginal();
  fireEvent.change(content, { target: { value: "unsaved" } });
  submit();
  await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce());
  owner.unmount();
  await act(() => {
    if (!reject) throw new Error("Missing rejection handler");
    reject(new Error("Late failure"));
  });
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      "Could not save file note",
      { description: "Late failure" },
    ),
  );
});

test("read-only notes remain visible without editing controls", () => {
  mocks.canEdit = false;
  setup();
  expect(screen.getByText("before")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add note" })).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Actions for note original" }),
  ).toBeNull();
});
