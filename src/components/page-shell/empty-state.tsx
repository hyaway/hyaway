// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

interface EmptyStateProps {
  message: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ message, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "text-muted-foreground flex flex-col items-center gap-4 py-12 text-center xl:items-start xl:text-start",
        className,
      )}
    >
      <p>{message}</p>
      {action}
    </div>
  );
}
