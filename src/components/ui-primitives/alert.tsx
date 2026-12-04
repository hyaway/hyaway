// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type * as React from "react";
import type { VariantProps } from "class-variance-authority";

const alertVariants = cva(
  "group/alert relative grid w-full grid-cols-[minmax(0,1fr)] items-start gap-1 rounded-lg border px-[calc(var(--alert-py)+(1lh-1cap)/2)] py-(--alert-py) text-left text-sm [--alert-icon-size:--spacing(6)] [--alert-py:--spacing(4)] has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-20 has-[>svg]:grid-cols-[auto_minmax(0,1fr)] has-[>svg]:gap-x-3 has-[>svg]:pl-[calc(var(--alert-py)+(1lh-var(--alert-icon-size))/2)] *:[svg]:row-span-2 *:[svg]:my-[calc((1lh-var(--alert-icon-size))/2)] *:[svg]:size-(--alert-icon-size) *:[svg]:text-current",
  {
    variants: {
      variant: {
        default: "bg-card text-card-foreground",
        destructive:
          "text-destructive bg-card *:data-[slot=alert-description]:text-destructive/90 *:[svg]:text-current",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Alert({
  className,
  variant,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
  return (
    <div
      data-slot="alert"
      role="alert"
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-title"
      className={cn(
        "[&_a]:hover:text-foreground min-w-0 font-medium wrap-break-word group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3",
        className,
      )}
      {...props}
    />
  );
}

function AlertDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-description"
      className={cn(
        "text-muted-foreground [&_a]:hover:text-foreground min-w-0 text-sm text-balance wrap-break-word md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4",
        className,
      )}
      {...props}
    />
  );
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="alert-action"
      className={cn("absolute top-2.5 right-3", className)}
      {...props}
    />
  );
}

export { Alert, AlertTitle, AlertDescription, AlertAction };
