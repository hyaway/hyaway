// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { useQuery } from "@tanstack/react-query";
import { ThumbnailImage } from "@/components/thumbnail/thumbnail-image";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui-primitives/sheet";
import { Button } from "@/components/ui-primitives/button";
import { useFileTagsDisplaySortMode } from "@/components/settings/file-tags-settings";
import { useAllKnownTagsServiceQuery } from "@/integrations/hydrus-api/queries/services";
import { singleFileMetadataOptions } from "@/integrations/hydrus-api/queries/file-metadata-query-options";
import { useIsApiConfigured } from "@/integrations/hydrus-api/hydrus-config-store";
import { formatBytes, formatDuration } from "@/lib/format-utils";
import { FileTagsSidebarSortControls } from "./file-tags-sidebar-sort-controls";
import { TagsSidebar } from "./tags-sidebar";
import { useDeferredFileTags } from "./use-deferred-file-tags";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

export function FileTagsSheet({
  fileId,
  initialMetadata,
  onClose,
}: {
  fileId: number;
  initialMetadata?: FileMetadata;
  onClose: () => void;
}) {
  const isConfigured = useIsApiConfigured();
  const metadata = useQuery({
    ...singleFileMetadataOptions(fileId),
    initialData: initialMetadata,
    enabled: isConfigured,
  });
  const services = useAllKnownTagsServiceQuery();
  const sortMode = useFileTagsDisplaySortMode();
  const fileSummary = [
    metadata.data?.filetype_human,
    formatBytes(metadata.data?.size),
  ]
    .filter(Boolean)
    .join(" / ");
  const contentSummary = [
    metadata.data?.width && metadata.data.height
      ? `${metadata.data.width} x ${metadata.data.height}`
      : undefined,
    formatDuration(metadata.data?.duration),
  ]
    .filter(Boolean)
    .join(" / ");
  const {
    tags,
    fileId: tagsFileId,
    isStale,
  } = useDeferredFileTags({
    metadata: metadata.data,
    allTagsServiceId: services.data,
    sortMode,
  });
  const loading =
    metadata.isPending ||
    (metadata.isFetching && metadata.data?.tags === undefined) ||
    services.isPending ||
    (isStale && tags.length === 0);
  const error = metadata.isError
    ? "Could not load this file's tags."
    : services.isError
      ? "Could not load tag services."
      : !loading && !services.data
        ? "The all known tags service is unavailable."
        : !loading && metadata.data.tags === undefined
          ? "Tag metadata is unavailable for this file."
          : undefined;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="bg-sidebar text-sidebar-foreground w-full gap-0 p-0 sm:max-w-md md:pl-1">
        <SheetTitle className="sr-only">File tags</SheetTitle>
        <SheetDescription className="text-muted-foreground flex items-center gap-2 px-2 pt-6 pr-12 text-xs">
          <ThumbnailImage
            fileId={fileId}
            className="h-auto max-h-10 w-auto max-w-10 shrink-0 rounded-sm object-contain md:max-h-16 md:max-w-16"
            width={metadata.data?.thumbnail_width ?? undefined}
            height={metadata.data?.thumbnail_height ?? undefined}
            loading="eager"
          />
          <span className="flex min-w-0 flex-col gap-1">
            <span className="text-sidebar-foreground">
              {fileSummary || `File ${fileId}`}
            </span>
            {contentSummary && <span>{contentSummary}</span>}
          </span>
        </SheetDescription>
        {loading ? (
          <p role="status" className="text-muted-foreground p-2">
            Loading tags…
          </p>
        ) : error ? (
          <div className="flex flex-col items-start gap-3 p-2">
            <p role="alert">{error}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void metadata.refetch();
                void services.refetch();
              }}
            >
              Try again
            </Button>
          </div>
        ) : tags.length === 0 ? (
          <p className="text-muted-foreground p-2">No tags for this file.</p>
        ) : (
          <div
            className="contents"
            inert={tagsFileId !== fileId}
            aria-busy={isStale}
          >
            <TagsSidebar
              tags={tags}
              itemsCount={1}
              title="File tags"
              showIndex={false}
              headerControls={<FileTagsSidebarSortControls />}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
