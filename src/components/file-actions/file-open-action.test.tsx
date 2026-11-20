// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { cleanup, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { linkOptions } from "@tanstack/react-router";
import { afterEach, beforeEach, expect, test } from "vitest";
import { FileMetadataSchema } from "@/integrations/hydrus-api/models";
import { getCachedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import { useFileOpenActionBuilder } from "./file-open-action";

const metadata = FileMetadataSchema.parse({
  file_id: 42,
  hash: "test",
  width: 640,
  height: 480,
  mime: "image/png",
  ext: "png",
  filetype_enum: 2,
  filetype_forced: false,
  filetype_human: "PNG",
  duration: null,
  has_audio: false,
  num_frames: null,
  num_words: null,
  size: 1024,
});

let client: QueryClient;

beforeEach(() => {
  client = new QueryClient();
});

afterEach(() => {
  cleanup();
  client.clear();
});

test.each([
  {
    name: "standalone",
    getFileLink: (fileId: number) =>
      linkOptions({
        to: "/file/$fileId",
        params: { fileId: String(fileId) },
      }),
  },
  {
    name: "contextual",
    getFileLink: (fileId: number) =>
      linkOptions({
        to: "/review/results/$direction/$fileId",
        params: { direction: "right", fileId: String(fileId) },
      }),
  },
])(
  "builds $name Open actions that prepare only the activated file",
  ({ getFileLink }) => {
    const { result } = renderHook(() => useFileOpenActionBuilder(getFileLink), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    const next = { ...metadata, file_id: 43 };
    const firstAction = result.current(metadata);
    const nextAction = result.current(next);

    expect(firstAction).toMatchObject(getFileLink(metadata.file_id));
    expect(nextAction).toMatchObject(getFileLink(next.file_id));
    expect(
      getCachedSingleFileMetadata(client, metadata.file_id),
    ).toBeUndefined();
    expect(getCachedSingleFileMetadata(client, next.file_id)).toBeUndefined();

    firstAction.onClick?.();

    expect(getCachedSingleFileMetadata(client, metadata.file_id)).toBe(
      metadata,
    );
    expect(getCachedSingleFileMetadata(client, next.file_id)).toBeUndefined();

    nextAction.onClick?.();

    expect(getCachedSingleFileMetadata(client, next.file_id)).toBe(next);
  },
);
