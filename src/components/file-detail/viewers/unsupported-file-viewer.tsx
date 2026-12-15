// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { IconFileSad } from "@tabler/icons-react";
import { useIsStandalonePwa } from "@/hooks/use-is-standalone-pwa";
import { cn } from "@/lib/utils";
import { viewerFixedHeight } from "./style-constants";

interface UnsupportedFileViewerProps {
  fileUrl: string;
  mime: string;
}

export function UnsupportedFileViewer({
  fileUrl,
  mime,
}: UnsupportedFileViewerProps) {
  const isStandalonePwa = useIsStandalonePwa();

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded border p-8",
        viewerFixedHeight,
      )}
    >
      <IconFileSad stroke={1.5} className="text-muted-foreground size-12" />
      <p className="text-muted-foreground">
        This file type ({mime}) is not currently viewable inline.
      </p>
      <a
        href={fileUrl}
        target={isStandalonePwa ? undefined : "_blank"}
        rel={isStandalonePwa ? undefined : "noopener noreferrer"}
        className="text-link underline underline-offset-4"
      >
        Open file
      </a>
    </div>
  );
}
