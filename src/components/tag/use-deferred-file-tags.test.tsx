// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom

import { useLayoutEffect } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { TagStatus } from "@/integrations/hydrus-api/models";
import { useDeferredFileTags } from "./use-deferred-file-tags";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileTagsSortMode } from "@/stores/tags-settings-store";

type Metadata = Pick<FileMetadata, "file_id" | "tags">;
type Snapshot = {
  requestedFileId: number | undefined;
  displayedFileId: number | undefined;
  sortMode: FileTagsSortMode;
  tags: Array<string>;
  isStale: boolean;
};

function metadata(fileId: number, tags: Array<string>): Metadata {
  return {
    file_id: fileId,
    tags: {
      all: {
        display_tags: { [TagStatus.CURRENT]: tags },
        storage_tags: {},
      },
    },
  };
}

function Probe({
  data,
  sortMode = "namespace",
  onCommit,
}: {
  data: Metadata | undefined;
  sortMode?: FileTagsSortMode;
  onCommit: (snapshot: Snapshot) => void;
}) {
  const prepared = useDeferredFileTags({
    metadata: data,
    allTagsServiceId: "all",
    sortMode,
  });
  useLayoutEffect(() => {
    onCommit({
      requestedFileId: data?.file_id,
      displayedFileId: prepared.fileId,
      sortMode,
      tags: prepared.tags.map(({ namespace, tag }) =>
        namespace ? `${namespace}:${tag}` : tag,
      ),
      isStale: prepared.isStale,
    });
  });
  return null;
}

afterEach(cleanup);

test("commits the sort preference before preparing the new tag order", () => {
  const data = metadata(1, ["series:z", "creator:a"]);
  const commits: Array<Snapshot> = [];
  const onCommit = (snapshot: Snapshot) => commits.push(snapshot);
  const { rerender } = render(<Probe data={data} onCommit={onCommit} />);
  commits.length = 0;

  rerender(<Probe data={data} sortMode="api" onCommit={onCommit} />);

  expect(commits[0]).toMatchObject({
    sortMode: "api",
    tags: ["creator:a", "series:z"],
    isStale: true,
  });
  expect(commits.at(-1)).toMatchObject({
    sortMode: "api",
    tags: ["series:z", "creator:a"],
    isStale: false,
  });
});

test("keeps the previous tags associated with their file until new tags commit", () => {
  const oldData = metadata(1, ["creator:old"]);
  const newData = metadata(2, ["creator:new"]);
  const commits: Array<Snapshot> = [];
  const onCommit = (snapshot: Snapshot) => commits.push(snapshot);
  const { rerender } = render(<Probe data={oldData} onCommit={onCommit} />);
  commits.length = 0;

  rerender(<Probe data={newData} onCommit={onCommit} />);

  expect(commits[0]).toMatchObject({
    requestedFileId: 2,
    displayedFileId: 1,
    tags: ["creator:old"],
    isStale: true,
  });
  expect(commits.at(-1)).toMatchObject({
    requestedFileId: 2,
    displayedFileId: 2,
    tags: ["creator:new"],
    isStale: false,
  });
});

test("defers clearing old tags when the next file metadata is not cached", () => {
  const data = metadata(1, ["creator:old"]);
  const commits: Array<Snapshot> = [];
  const onCommit = (snapshot: Snapshot) => commits.push(snapshot);
  const { rerender } = render(<Probe data={data} onCommit={onCommit} />);
  commits.length = 0;

  rerender(<Probe data={undefined} onCommit={onCommit} />);

  expect(commits[0]).toMatchObject({
    displayedFileId: 1,
    tags: ["creator:old"],
    isStale: true,
  });
  expect(commits.at(-1)).toMatchObject({
    displayedFileId: undefined,
    tags: [],
    isStale: false,
  });
});
