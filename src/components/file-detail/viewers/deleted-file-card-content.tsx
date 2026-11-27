// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconBan } from "@tabler/icons-react";
import { BlurhashCanvas } from "@/components/blurhash-canvas";
import { cn } from "@/lib/utils";

export function DeletedFileCardContent({
  blurhash,
  className,
}: {
  blurhash?: string | null;
  className?: string;
}) {
  return (
    <div
      data-deleted-file-card=""
      className={cn(
        "relative flex h-full w-full flex-col items-center justify-center gap-4 overflow-hidden p-8 select-none",
        className,
      )}
    >
      {blurhash && (
        <BlurhashCanvas
          blurhash={blurhash}
          width={32}
          height={32}
          className="absolute inset-0 h-full w-full"
        />
      )}
      <div className="relative z-10 flex flex-col items-center gap-4 rounded-sm bg-black/50 p-8 text-white backdrop-blur-xs">
        <IconBan className="size-12" />
        <p>This file has been deleted and is no longer available.</p>
      </div>
    </div>
  );
}
