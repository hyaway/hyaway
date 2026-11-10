// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export type FileOperationAvailability<TReason extends string> =
  | { status: "ready" }
  | { status: "unchanged" }
  | { status: "unavailable"; reason: TReason; message: string };

export type FileOperationCompletion =
  { status: "succeeded" } | { status: "failed"; error: unknown };

export type FileOperationDispatch = {
  status: "dispatched";
  completion: Promise<FileOperationCompletion>;
};

export type FileOperationExecution<TReason extends string> =
  | Exclude<FileOperationAvailability<TReason>, { status: "ready" }>
  | FileOperationDispatch;
