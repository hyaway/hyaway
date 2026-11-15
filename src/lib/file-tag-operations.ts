// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

export interface TagOperation {
  type: "add" | "remove";
  serviceKey: string;
  tag: string;
}

export interface TagOperationDraft {
  type?: "add" | "remove";
  serviceKey?: string;
  tag?: string;
}

export function getConfiguredTagOperation(
  draft: TagOperationDraft | undefined,
): TagOperation | { error: string } {
  if (draft?.type !== "add" && draft?.type !== "remove")
    return { error: "Choose add or remove." };
  if (!draft.serviceKey) return { error: "Choose a local tag domain." };
  const tag = draft.tag?.trim();
  if (!tag) return { error: "Enter a tag." };
  return { type: draft.type, serviceKey: draft.serviceKey, tag };
}
