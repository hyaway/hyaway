// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useQueryClient } from "@tanstack/react-query";
import { seedSingleFileMetadata } from "@/integrations/hydrus-api/queries/file-metadata-cache";
import type { FileMetadata } from "@/integrations/hydrus-api/models";
import type { LinkComponentProps, LinkOptions } from "@tanstack/react-router";

export type FileOpenAction = LinkComponentProps & {
  onClick?: () => void;
};

export function useFileOpenActionBuilder(
  getFileLink: (fileId: number) => LinkOptions,
) {
  const queryClient = useQueryClient();

  return (metadata: FileMetadata): FileOpenAction => ({
    ...getFileLink(metadata.file_id),
    onClick: () => seedSingleFileMetadata(queryClient, metadata),
  });
}
