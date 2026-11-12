// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export function mutationTargetsFile(variables: unknown, fileId: number) {
  if (typeof variables !== "object" || variables === null) return false;
  if ("file_id" in variables && variables.file_id === fileId) return true;
  if ("fileId" in variables && variables.fileId === fileId) return true;
  return (
    "file_ids" in variables &&
    Array.isArray(variables.file_ids) &&
    variables.file_ids.includes(fileId)
  );
}
