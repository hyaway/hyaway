// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useDeferredValue, useMemo } from "react";
import { createTagItems } from "@/lib/tag-sidebar-items";
import { sortTagItems } from "@/lib/tag-sidebar-sort";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { FileTagsSortMode } from "@/stores/tags-settings-store";

export function useDeferredFileTags({
  metadata,
  allTagsServiceId,
  sortMode,
}: {
  metadata: Pick<FileMetadata, "file_id" | "tags"> | undefined;
  allTagsServiceId: string | undefined;
  sortMode: FileTagsSortMode;
}) {
  const source = useMemo(
    () => ({ metadata, allTagsServiceId, sortMode }),
    [metadata, allTagsServiceId, sortMode],
  );
  const deferredSource = useDeferredValue(source);
  const tags = useMemo(
    () =>
      sortTagItems(
        createTagItems(
          deferredSource.metadata ? [deferredSource.metadata] : [],
          deferredSource.allTagsServiceId,
        ),
        deferredSource.sortMode,
      ),
    [deferredSource],
  );

  return {
    tags,
    fileId: deferredSource.metadata?.file_id,
    isStale: deferredSource !== source,
  };
}
