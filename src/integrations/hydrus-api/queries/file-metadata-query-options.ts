// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { queryOptions } from "@tanstack/react-query";
import { getFileMetadata } from "../api-client";

export function singleFileMetadataOptions(fileId: number) {
  return queryOptions({
    queryKey: ["getSingleFileMetadata", fileId] as const,
    // Gallery seeds must refresh once despite the normal infinite stale time.
    staleTime: (query) => (query.state.dataUpdatedAt === 0 ? 0 : Infinity),
    queryFn: async () => {
      const response = await getFileMetadata([fileId]);
      if (response.metadata.length === 0) {
        throw new Error("File not found.");
      }
      return response.metadata[0];
    },
  });
}
