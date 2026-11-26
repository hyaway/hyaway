// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconBan, IconMailFilled, IconTrashFilled } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import type { FileMetadata } from "@/integrations/hydrus-api/models";

export function FileStateOverlay({
  data,
  className,
}: {
  data: Pick<FileMetadata, "is_inbox" | "is_trashed" | "is_deleted">;
  className?: string;
}) {
  if (!data.is_inbox && !data.is_trashed && !data.is_deleted) {
    return null;
  }

  return (
    <div
      className={cn(
        "bg-card/50 pointer-events-none absolute top-2 left-2 z-20 flex items-center gap-2 px-2 py-1 sm:top-3 sm:left-3",
        className,
      )}
    >
      {data.is_inbox && (
        <IconMailFilled
          className="text-foreground size-4"
          role="img"
          aria-label="In inbox"
        />
      )}
      {data.is_trashed && (
        <IconTrashFilled
          className="text-destructive size-4"
          role="img"
          aria-label="Trashed"
        />
      )}
      {data.is_deleted && !data.is_trashed && (
        <IconBan
          className="text-destructive size-4"
          role="img"
          aria-label="Permanently deleted"
        />
      )}
    </div>
  );
}
