// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { resolveFileNoteOperation } from "./file-note-operations";
import type { FileNoteOperation, FileNoteTarget } from "./file-note-operations";

const ready = { canEditNotes: true, isPending: false };
const target: FileNoteTarget = {
  file_id: 42,
  notes: { original: "original text", existing: "existing text" },
};
const save: FileNoteOperation = {
  type: "save",
  name: "original",
  previousName: "original",
  content: "updated text",
};

test("save trims the name but preserves the exact content", () => {
  expect(
    resolveFileNoteOperation(
      { type: "save", name: " new ", content: " text \n" },
      42,
      target,
      ready,
    ),
  ).toEqual({
    status: "ready",
    operation: { type: "save", name: "new", content: " text \n" },
  });
});

test("renaming preserves the original exact name", () => {
  expect(
    resolveFileNoteOperation({ ...save, name: "renamed" }, 42, target, ready),
  ).toMatchObject({
    status: "ready",
    operation: { previousName: "original", name: "renamed" },
  });
});

test("loaded metadata with an absent notes field supports adding the first note", () => {
  expect(
    resolveFileNoteOperation(
      { type: "save", name: "new", content: "text" },
      42,
      { file_id: 42 },
      ready,
    ),
  ).toMatchObject({ status: "ready" });
});

test.each([
  { type: "save", name: "existing", content: "new content" },
  {
    type: "save",
    name: "existing",
    previousName: "original",
    content: "existing text",
  },
] satisfies Array<FileNoteOperation>)(
  "refuses existing destination names for %j",
  (operation) => {
    expect(
      resolveFileNoteOperation(operation, 42, target, ready),
    ).toMatchObject({
      status: "unavailable",
      reason: "name-conflict",
      field: "name",
    });
  },
);

test("unchanged save uses current notes rather than the original editor snapshot", () => {
  expect(
    resolveFileNoteOperation(
      { ...save, content: "original text" },
      42,
      target,
      ready,
    ),
  ).toEqual({ status: "unchanged" });
  expect(
    resolveFileNoteOperation(
      { ...save, content: "original text" },
      42,
      {
        file_id: 42,
        notes: { original: "newer local value" },
      },
      ready,
    ),
  ).toMatchObject({ status: "ready" });
});

test("editing a locally deleted note refuses instead of silently recreating it", () => {
  expect(
    resolveFileNoteOperation(save, 42, { file_id: 42 }, ready),
  ).toMatchObject({
    status: "unavailable",
    reason: "note-missing",
  });
});

test.each([
  { type: "save", name: "new", content: "text" },
  { ...save, name: "renamed" },
] satisfies Array<FileNoteOperation>)(
  "Add/Rename requires loaded file metadata for %j",
  (operation) => {
    expect(
      resolveFileNoteOperation(operation, 42, undefined, ready),
    ).toMatchObject({
      status: "unavailable",
      reason: "metadata-required",
    });
  },
);

test("same-name Save and explicit Delete can execute without metadata", () => {
  expect(resolveFileNoteOperation(save, 42, undefined, ready)).toMatchObject({
    status: "ready",
  });
  expect(
    resolveFileNoteOperation(
      { type: "delete", name: "original" },
      42,
      undefined,
      ready,
    ),
  ).toMatchObject({ status: "ready" });
});

test("Delete is unchanged for a known absent note", () => {
  expect(
    resolveFileNoteOperation(
      { type: "delete", name: "missing" },
      42,
      target,
      ready,
    ),
  ).toEqual({ status: "unchanged" });
});

test.each([
  [{ ...save, name: " " }, "name-required", "name"],
  [{ ...save, content: "\n " }, "content-required", "content"],
  [{ type: "delete", name: "" }, "name-required", "name"],
] as const)(
  "returns field-specific errors for %j",
  (operation, reason, field) => {
    expect(
      resolveFileNoteOperation(operation, 42, target, ready),
    ).toMatchObject({ status: "unavailable", reason, field });
  },
);

test.each([
  [{ canEditNotes: undefined }, "permissions-loading"],
  [{ canEditNotes: false }, "missing-permission"],
  [{ isPending: true }, "pending"],
] as const)("checks shared availability for %j", (capabilities, reason) => {
  expect(
    resolveFileNoteOperation(save, 42, target, { ...ready, ...capabilities }),
  ).toMatchObject({ status: "unavailable", reason });
});

test.each([0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid file ID %s",
  (fileId) => {
    expect(resolveFileNoteOperation(save, fileId, target, ready)).toMatchObject(
      { status: "unavailable", reason: "invalid-file" },
    );
  },
);

test("inherited object properties are not note name collisions", () => {
  expect(
    resolveFileNoteOperation(
      { type: "save", name: "toString", content: "text" },
      42,
      { file_id: 42, notes: {} },
      ready,
    ),
  ).toMatchObject({ status: "ready" });
});

test("unsupported operations throw rather than becoming Delete", () => {
  expect(() =>
    resolveFileNoteOperation(
      // @ts-expect-error Unsupported note operations must be handled explicitly.
      { type: "clear", name: "original" },
      42,
      target,
      ready,
    ),
  ).toThrow("Unhandled file note operation.");
});
