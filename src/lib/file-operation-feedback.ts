// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { toast } from "sonner";
import type { FileOperationAvailability } from "./file-operation-results";

export function notifyFileOperationUnavailable(
  result: Extract<FileOperationAvailability<string>, { status: "unavailable" }>,
) {
  toast.error(result.message);
}

export function notifyFileOperationFailure(message: string, error: unknown) {
  toast.error(message, {
    description: error instanceof Error ? error.message : String(error),
  });
}
