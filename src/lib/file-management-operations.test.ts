// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from "vitest";
import {
  getFileManagementChange,
  resolveFileManagementOperation,
} from "./file-management-operations";
import type {
  FileManagementOperation,
  FileManagementTarget,
} from "./file-management-operations";

const operations: Array<FileManagementOperation> = [
  "archive",
  "unarchive",
  "trash",
  "untrash",
];
const allowed = { canManageFiles: true, isPending: false };

describe("file-management operations", () => {
  it("rejects unsupported operations instead of treating them as trash operations", () => {
    expect(() => {
      // @ts-expect-error Exercise unsupported runtime input and keep the operation type narrow.
      getFileManagementChange("rotate", { is_trashed: false });
    }).toThrow("Unhandled file-management operation: rotate");
  });

  it.each([
    ["archive", { is_inbox: true }, "changed"],
    ["archive", { is_inbox: false }, "unchanged"],
    ["unarchive", { is_inbox: false }, "changed"],
    ["unarchive", { is_inbox: true }, "unchanged"],
    ["trash", { is_trashed: false }, "changed"],
    ["trash", { is_trashed: true }, "unchanged"],
    ["untrash", { is_trashed: true }, "changed"],
    ["untrash", { is_trashed: false }, "unchanged"],
  ] satisfies Array<
    [
      FileManagementOperation,
      Omit<FileManagementTarget, "file_id">,
      "changed" | "unchanged",
    ]
  >)("detects %s state changes from %j", (operation, state, expected) => {
    expect(getFileManagementChange(operation, state)).toBe(expected);
    expect(
      resolveFileManagementOperation(
        operation,
        { file_id: 42, ...state },
        allowed,
      ),
    ).toEqual({ status: expected === "changed" ? "ready" : "unchanged" });
  });

  it.each(operations)(
    "allows best-effort %s without inventing a previous state",
    (operation) => {
      expect(getFileManagementChange(operation, {})).toBe("unknown");
      expect(
        resolveFileManagementOperation(operation, { file_id: 42 }, allowed),
      ).toEqual({ status: "ready" });
    },
  );

  it("does not collapse inbox and trash into mutually exclusive states", () => {
    const target = { file_id: 42, is_inbox: true, is_trashed: true };
    expect(resolveFileManagementOperation("archive", target, allowed)).toEqual({
      status: "ready",
    });
    expect(resolveFileManagementOperation("trash", target, allowed)).toEqual({
      status: "unchanged",
    });
  });

  it.each(operations)("checks availability for %s", (operation) => {
    for (const [target, capabilities, reason] of [
      [{ file_id: 0 }, allowed, "invalid-file"],
      [{ file_id: NaN }, allowed, "invalid-file"],
      [{ file_id: 1.5 }, allowed, "invalid-file"],
      [
        { file_id: 42 },
        { canManageFiles: undefined, isPending: false },
        "permissions-loading",
      ],
      [
        { file_id: 42 },
        { canManageFiles: false, isPending: false },
        "missing-permission",
      ],
      [
        { file_id: 42, is_deleted: true, is_trashed: false },
        allowed,
        "permanently-deleted",
      ],
      [{ file_id: 42 }, { canManageFiles: true, isPending: true }, "pending"],
    ] as const) {
      expect(
        resolveFileManagementOperation(operation, target, capabilities),
      ).toEqual({
        status: "unavailable",
        reason,
        message: expect.any(String),
      });
    }
  });

  it("does not confuse trash or unknown trash state with permanent deletion", () => {
    for (const is_trashed of [true, undefined]) {
      expect(
        resolveFileManagementOperation(
          "untrash",
          { file_id: 42, is_deleted: true, is_trashed },
          allowed,
        ),
      ).toEqual({ status: "ready" });
    }
  });
});
