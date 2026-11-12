// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { expect, test } from "vitest";
import { getFileManagementChange } from "./file-management-operations";

test.each([
  ["archive", { is_inbox: true }, "changed"],
  ["archive", { is_inbox: false }, "unchanged"],
  ["unarchive", { is_inbox: false }, "changed"],
  ["unarchive", { is_inbox: true }, "unchanged"],
  ["trash", { is_trashed: false }, "changed"],
  ["untrash", { is_trashed: true }, "changed"],
  ["archive", {}, "unknown"],
] as const)(
  "%s identifies prior state without changing the requested action",
  (operation, state, expected) => {
    expect(getFileManagementChange(operation, state)).toBe(expected);
  },
);
