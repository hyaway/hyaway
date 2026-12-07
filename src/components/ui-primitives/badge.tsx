// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
import type { VariantProps } from "class-variance-authority";

const badgeVariants = cva(
  "focus-visible:ring-focus-ring aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive group/badge inline-flex w-fit shrink-0 items-center justify-center overflow-hidden rounded-4xl border border-transparent font-medium whitespace-nowrap transition-all outline-none select-all focus-visible:ring-2 [&>svg]:pointer-events-none",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
        secondary:
          "bg-secondary text-secondary-foreground [a]:hover:bg-secondary/80",
        destructive:
          "bg-destructive/10 [a]:hover:bg-destructive/20 text-destructive dark:bg-destructive/20",
        outline:
          "border-border text-foreground [a]:hover:bg-secondary [a]:hover:text-secondary-foreground bg-input/30",
        ghost:
          "hover:bg-secondary hover:text-secondary-foreground dark:hover:bg-muted/50",
        overlay:
          "bg-popover dark:bg-background relative isolate border-0 text-(--badge-overlay) shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--badge-overlay)_32%,transparent)] before:pointer-events-none before:absolute before:inset-0 before:-z-1 before:bg-[color-mix(in_oklab,var(--badge-overlay)_14%,transparent)] before:transition-colors hover:before:bg-[color-mix(in_oklab,var(--badge-overlay)_22%,transparent)] dark:shadow-none dark:before:bg-[color-mix(in_srgb,var(--badge-overlay)_20%,transparent)] dark:hover:before:bg-[color-mix(in_srgb,var(--badge-overlay)_25%,transparent)]",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-11 gap-2 px-4 text-sm has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&>svg]:size-6",
        "default-wrap":
          "h-auto min-h-11 shrink gap-2 overflow-visible px-4 py-1.5 text-sm break-normal wrap-anywhere whitespace-normal has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 [&>svg]:size-6",
        "compact-mobile-wrap":
          "h-auto min-h-11 shrink gap-2 overflow-visible px-4 py-1.5 text-sm break-normal wrap-anywhere whitespace-normal has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3 max-sm:min-h-9 max-sm:gap-1.5 max-sm:px-3 max-sm:py-1 [&>svg]:size-6 max-sm:[&>svg]:size-5",
        xs: "h-7 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:size-4",
        sm: "h-9 gap-1.5 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&>svg]:size-5",
        lg: "h-12 gap-2 px-5 text-sm has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4 [&>svg]:size-6",
        xl: "h-14 gap-2.5 px-6 text-base has-data-[icon=inline-end]:pr-5 has-data-[icon=inline-start]:pl-5 [&>svg]:size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  size = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ className, variant, size })),
      },
      props,
    ),
    render,
    state: {
      slot: "badge",
      variant,
      size,
    },
  });
}

export { Badge, badgeVariants };
