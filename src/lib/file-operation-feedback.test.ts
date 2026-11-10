// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, expect, test, vi } from "vitest";
import { toast } from "sonner";
import {
  notifyFileOperationFailure,
  notifyFileOperationUnavailable,
} from "./file-operation-feedback";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
beforeEach(() => vi.clearAllMocks());

test("reports the existing unavailable result's message exactly once", () => {
  notifyFileOperationUnavailable({
    status: "unavailable",
    reason: "pending",
    message:
      "A file-management operation is already in progress for this file.",
  });
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    "A file-management operation is already in progress for this file.",
  );
});

test.each([
  [new Error("Hydrus rejected the write"), "Hydrus rejected the write"],
  ["Request failed", "Request failed"],
  [null, "null"],
  [undefined, "undefined"],
])("reports failure details for %s", (error, description) => {
  notifyFileOperationFailure("Could not archive file", error);
  expect(toast.error).toHaveBeenCalledExactlyOnceWith(
    "Could not archive file",
    {
      description,
    },
  );
});
