// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { queryOptions } from "@tanstack/react-query";
import { getFileMetadata } from "../api-client";

export function singleFileMetadataOptions(fileId: number) {
  return queryOptions({
    queryKey: ["getSingleFileMetadata", fileId] as const,
    queryFn: async () => {
      const response = await getFileMetadata([fileId]);
      if (response.metadata.length === 0) {
        throw new Error("File not found.");
      }
      return response.metadata[0];
    },
  });
}
